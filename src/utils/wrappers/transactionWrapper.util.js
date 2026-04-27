import mongoose from "mongoose";
import { CounterModel } from "../../models/counter.model.js";

// Note: the parameter - bulkPayload is used only if we are doing mongoose bulkwrite operation, this is to give a unique count uiid value to each doc

const runCounterTransactionWithRetry = async (table, callback, bulkPayload = [], maxRetries = 3, skipCounter = false) => {
    console.log(" Inside candidates case reached!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");

    let attempt = 0;
    
    while (attempt < maxRetries) {
        const session = await mongoose.startSession();
        session.startTransaction();
        let incCount = bulkPayload.length > 0 ? bulkPayload.length : 1; 
        let counter = { count: null };
      
console.log(" Running counter for:", table);
        try {
            if (!skipCounter) {
                counter = await CounterModel.findOneAndUpdate(
                 //   {$text: {$search: table}}, 
                 { table },
                //    { table, $inc: { count: incCount }},
                { $inc: { count: incCount }, $setOnInsert: { table } },
    
                    { new: true, upsert: true, session }
                );
                if (!counter) throw new Error('failed to update count!');
            }
      console.log(" Counter after increment:", table, counter);
            
            let data = (bulkPayload.length > 0) ? 
                bulkPayload.map((payload, index) => ({...payload, ...(!skipCounter && {uiid: (counter.count - bulkPayload.length + 1) + index}) }))
                : counter;

           const result = await callback(data, session);

            await session.commitTransaction();
            session.endSession(); 
 console.log(` Transaction success for ${table}`);

            return result;
        } catch (error) {
            await session.abortTransaction();
            session.endSession();
            attempt++; 

              console.error(`attempt ${attempt} transaction error :::`, error);


            console.log(`attempt ${attempt} transaction error ::: `, error);
            if (attempt === maxRetries) throw error;
        }
    }
};

const runTransactions = async (callback) => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const result = await callback(session);

        await session.commitTransaction();
        session.endSession();
        return result;
    } catch (error) {
        await session.abortTransaction();
        session.endSession();
        throw error;    
    }
}

export { runCounterTransactionWithRetry, runTransactions };