import { isMainThread, parentPort, workerData } from 'worker_threads';

import { RandomGenerator } from 'fast-prng-wasm';
import { WorkerBatchMode, WorkerSeedMode } from './enum.js';

const label = `worker-${workerData.workerNumber}-${workerData.prngType}`;
const countData = {
    pointCount: BigInt(workerData.pointCount),
};

if (!isMainThread) {
    const generator = new RandomGenerator(
        workerData.prngType,
        workerData.seedMode === WorkerSeedMode.ParentSeeded ? workerData.parentSeeds : null,
        workerData.workerNumber, // unique worker number ensures a unique jump count / stream increment
        workerData.arrayFillSize
    );

    // each worker reports at a slightly different batch size, so that their updates don't all arrive at the same time
    const workerBatchUpdateTriggerCount = 1020131 - (workerData.workerNumber * 3);

    let pointsGenerated = 0n;
    let pointsInCircle = 0n;
    let batchPointsGenerated = 0n;

    // GeneratorBatch mode confines all test logic to WASM. This is very fast because
    // it doesn't return large volumes of random numbers back to the JS runtime
    if (workerData.batchMode === WorkerBatchMode.GeneratorBatch) {
        while (pointsGenerated < countData.pointCount) {
            // Number of points we can test is the same as the worker batch report size,
            // so generally we just use this. On the final run, the batch size may be
            // smaller to complete the total number of remaining points
            const remainingPointsToTest = countData.pointCount - pointsGenerated;
            
            const pointTestCount = workerBatchUpdateTriggerCount < remainingPointsToTest
                ? workerBatchUpdateTriggerCount
                : Number(remainingPointsToTest);

            // generate and test random points
            pointsInCircle += BigInt(generator.batchTestUnitCirclePoints(pointTestCount));
            pointsGenerated += BigInt(pointTestCount);

            // report results to the main thread
            parentPort.postMessage({ pointsGenerated, pointsInCircle, batchPointsGenerated: BigInt(pointTestCount) });
        }
    }

    // ArrayFill mode consumes random numbers out of the WASM memory buffer and tests them
    // here in the JavaScript runtime. When you actually need the generated numbers in JS,
    // pulling them in bulk arrays like this is the fastest approach (unlike GeneratorBatch, 
    // which is faster still but keeps all heavy processing in WASM and only reports results to
    // JS for the final pi calculation)
    else if (workerData.batchMode === WorkerBatchMode.ArrayFill) {
        // each (x,y) coordinate pair consumes 2 random coordinate numbers from the output array
        const maxPointsPerRandomArray = generator.outputArraySize / 2;
        
        while (pointsGenerated < countData.pointCount) {
            // Number of points we can test before refilling the array has an upper limit (maxPointsPerRandomArray)
            // which is smaller than the worker batch report size, so we normally use this. On the final run, the
            // batch size may be smaller to complete the total number of remaining points
            const remainingPointsToTest = countData.pointCount - pointsGenerated;
            
            const pointTestCount = maxPointsPerRandomArray < remainingPointsToTest
                ? maxPointsPerRandomArray
                : Number(remainingPointsToTest);

            // generate the next batch of random numbers
            const nums = generator.coordSquaredArray();

            // test if points are within the unit circle of radius 1
            for (let i = 0; i < pointTestCount * 2; i += 2) {
                if (nums[i] + nums[i + 1] <= 1) {
                    pointsInCircle++;
                }
                pointsGenerated++;
                batchPointsGenerated++;
    
                // if we have reached the worker batch report size, report results to the main thread
                if (batchPointsGenerated === BigInt(workerBatchUpdateTriggerCount) || pointsGenerated === countData.pointCount) {
                    parentPort.postMessage({ pointsGenerated, pointsInCircle, batchPointsGenerated });
                    batchPointsGenerated = 0n;
                    break;
                }
            }
        }
    }
    
    // Single mode generates each random point one at a time
    else if (workerData.batchMode === WorkerBatchMode.Single) {
        for (let i = 0n; i < countData.pointCount; i++) {
            const xSquared = generator.coordSquared();
            const ySquared = generator.coordSquared();

            if (xSquared + ySquared <= 1) {
                pointsInCircle++;
            }
            pointsGenerated++;
            batchPointsGenerated++;

            // if we have reached the worker batch report size, report results to the main thread
            if (batchPointsGenerated === BigInt(workerBatchUpdateTriggerCount)) {
                parentPort.postMessage({ pointsGenerated, pointsInCircle, batchPointsGenerated });
                batchPointsGenerated = 0n;
            }
        }

        // send a final update, because it may have generated a number of points less than 
        // the worker batch update size on the final loop execution which still need to be reported
        parentPort.postMessage({ pointsGenerated, pointsInCircle, batchPointsGenerated });
    }
};
