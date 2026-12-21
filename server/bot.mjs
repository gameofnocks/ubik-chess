import { parentPort, workerData } from 'node:worker_threads'
import { think } from '../src/ai.js'
parentPort.postMessage(think(...workerData))
