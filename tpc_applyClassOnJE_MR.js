/**
 * @NApiVersion 2.1
 * @NScriptType MapReduceScript
 */

define(['N/search','N/record','N/log'],
    function(search, record, log)
    {


    function getInputData()
    {
    return search.create({
        type: "transaction",
        filters:
        [
            ["type","anyof","WOIssue","WOClose","WOCompl"], 
            "AND", 
            ["mainline","is","F"], 
            "AND", 
            ["class","anyof","@NONE@"],
            "AND", 
            ["createdfrom.class","noneof","@NONE@"], 
            "AND", 
            ["posting","is","T"]
        ],
        columns:
        [
            search.createColumn({name: "internalid", label: "Internal ID"}),
            search.createColumn({name: "account", label: "Account"}),
            search.createColumn({name: "debitamount", label: "Amount (Debit)"}),
            search.createColumn({name: "creditamount", label: "Amount (Credit)"}),
            search.createColumn({name: "department", label: "Department"}),
            search.createColumn({name: "location", label: "Location"}),
            search.createColumn({name: "entity", label: "Name"}),
            search.createColumn({name: "subsidiary", label: "Subsidiary"}),
            search.createColumn({name:'class',join:'createdFrom'})
        ]
        });
        }



    function map(context)
        {
            var result = JSON.parse(context.value);
            log.debug('Results of transactions with empty class: ', result);

            context.write({
                key: result.id,
                value: result.values
            });
        }  

    function journalExists(sourceTxnId)
        {
            var jeSearch = search.create({
                type: search.Type.JOURNAL_ENTRY,
                filters: [
                    ["memo","contains","WO_RECLASS_"+sourceTxnId]
                ],
                columns:["internalid"]
            });

            var result = jeSearch.run().getRange({
                start:0,
                end:1
            });

            return result && result.length > 0;
        }


    function reduce(context)
    {
        try {

            var txnId = context.key;

            if (journalExists(txnId))
            {
                log.debug('Skipping Already Processed Txn', txnId);
                return;
            }

            var lines = context.values;

            log.debug('Processing Transaction', txnId);

            var journal = record.create({
                type: record.Type.JOURNAL_ENTRY,
                isDynamic:true
            });

            var first = JSON.parse(lines[0]);
            if (!first.subsidiary || !first.subsidiary.value) {
                log.error('Missing subsidiary on first line', txnId);
                return;
                }

            var subsidiary =
            JSON.parse(lines[0]).subsidiary.value;

            journal.setValue({
                fieldId:'subsidiary',
                value:subsidiary
            });

            lines.forEach(function(lineStr)
            {
                var line = JSON.parse(lineStr);

                if (line.class && line.class.value)
                    return; // skip lines already having class

                var account =
                    line.account.value;

                var debit =
                    parseFloat(line.debitamount || 0);

                var credit =
                    parseFloat(line.creditamount || 0);

                if (!debit && !credit) return;

                var woClass =
                line['class.createdFrom']
                    ? line['class.createdFrom'].value
                    : null;

                log.debug('WO CLASS FOUND', woClass);

                /* ---------------- OFFSET (blank class) ---------------- */

                journal.selectNewLine({sublistId:'line'});

                journal.setCurrentSublistValue({
                    sublistId:'line',
                    fieldId:'account',
                    value:account
                });

                if (debit > 0)
                    journal.setCurrentSublistValue({
                        sublistId:'line',
                        fieldId:'credit',
                        value:debit
                    });

                if (credit > 0)
                    journal.setCurrentSublistValue({
                        sublistId:'line',
                        fieldId:'debit',
                        value:credit
                    });

                if (line.department)
                    journal.setCurrentSublistValue({
                        sublistId:'line',
                        fieldId:'department',
                        value:line.department.value
                    });

                if (line.location)
                    journal.setCurrentSublistValue({
                        sublistId:'line',
                        fieldId:'location',
                        value:line.location.value
                    });

                if (line.entity)
                    journal.setCurrentSublistValue({
                        sublistId:'line',
                        fieldId:'entity',
                        value:line.entity.value
                    });

                journal.commitLine({sublistId:'line'});


                /* ---------------- APPLY (WO class) ---------------- */

                journal.selectNewLine({sublistId:'line'});

                journal.setCurrentSublistValue({
                    sublistId:'line',
                    fieldId:'account',
                    value:account
                });

                if (debit > 0)
                    journal.setCurrentSublistValue({
                        sublistId:'line',
                        fieldId:'debit',
                        value:debit
                    });

                if (credit > 0)
                    journal.setCurrentSublistValue({
                        sublistId:'line',
                        fieldId:'credit',
                        value:credit
                    });
                if (line.department)
                    journal.setCurrentSublistValue({
                        sublistId:'line',
                        fieldId:'department',
                        value:line.department.value
                    });

                if (line.location)
                    journal.setCurrentSublistValue({
                        sublistId:'line',
                        fieldId:'location',
                        value:line.location.value
                    });

                if (line.entity)
                    journal.setCurrentSublistValue({
                        sublistId:'line',
                        fieldId:'entity',
                        value:line.entity.value
                    });

                if (woClass)
                    journal.setCurrentSublistValue({
                        sublistId:'line',
                        fieldId:'class',
                        value:woClass
                    });

                journal.commitLine({sublistId:'line'});
            });

                journal.setValue({
                fieldId:'memo',
                value:'WO_RECLASS_'+txnId
            });

            if (journal.getLineCount({sublistId:'line'}) === 0)
            {
                log.debug('No lines created', txnId);
                return;
            }

            var journalId = journal.save();

            log.audit(
                'Journal Created',
                'Txn '+txnId+' → JE '+journalId
            );

            

        }
        catch(e)
        {
            log.error('Reduce Error',e);
        }
    }


    function summarize(summary)
    {
        log.audit('MapReduce Finished','Execution Complete');
    }

    return {
        getInputData:getInputData,
        map:map,
        reduce:reduce,
        summarize:summarize
    };

    });