/**
 * Custom GL Plugin - Reclass blank Class lines into Work Order Class
 * SuiteScript 1.0 (Line-by-Line Mirror Version)
 */

function customizeGlImpact(transactionRecord, standardLines, customLines, book)
{
  try {

    nlapiLogExecution('DEBUG','SCRIPT STARTED','customizeGlImpact');

    var recordType = transactionRecord.getRecordType();
    if (recordType !== 'workorderissue' &&
        recordType !== 'workordercompletion' &&
        recordType !== 'workorderclose' &&
        recordType !== 'invoice') return;

    var recordId   = transactionRecord.getId();
    var workOrderId = transactionRecord.getFieldValue('createdfrom');
    if (!workOrderId) return;

    var wo = nlapiLoadRecord('workorder', workOrderId);
    var headerClass = wo.getFieldValue('class');
    if (!headerClass) return;

    var headerClassId = parseInt(headerClass,10);
    if (isNaN(headerClassId)) return;

    var count = standardLines.getCount();
    nlapiLogExecution('DEBUG','GL Line Count',count);

    var tag = '[WO CLASS RECLASS] ';

    for (var i = 0; i < count; i++)
    {
        var line = standardLines.getLine(i);
        if (!line) continue;
        if (!line.isPosting()) continue;

        // Only lines where class is blank
        if (line.getClassId()) continue;

        var accountId  = line.getAccountId();
        var debit      = parseFloat(line.getDebitAmount() || 0);
        var credit     = parseFloat(line.getCreditAmount() || 0);
        var entity     = line.getEntityId();
        var department = line.getDepartmentId();
        var location   = line.getLocationId();
        var memo       = line.getMemo();

        if (!debit && !credit) continue;

        /* ---------------- OFFSET (reverse original) ---------------- */

        var off = customLines.addNewLine();
        off.setAccountId(accountId);

        if (debit > 0) off.setCreditAmount(debit);
        if (credit > 0) off.setDebitAmount(credit);

        off.setMemo(tag + 'OFFSET | Txn ' + recordId + ' WO ' + workOrderId);
        off.setClassId(null);
        nlapiLogExecution('DEBUG','classId on offset line',off.getClassId());
        if (entity) off.setEntityId(entity);
        if (department) off.setDepartmentId(department);
        if (location) off.setLocationId(location);


        /* ---------------- APPLY (same line but with class) ---------------- */

        var app = customLines.addNewLine();
        app.setAccountId(accountId);

        if (debit > 0) app.setDebitAmount(debit);
        if (credit > 0) app.setCreditAmount(credit);

        app.setClassId(headerClassId);

        if (entity) app.setEntityId(entity);
        if (department) app.setDepartmentId(department);
        if (location) app.setLocationId(location);

        app.setMemo(tag + 'APPLY WO CLASS ' + headerClassId);

        nlapiLogExecution('DEBUG','Mirrored Line',
            'Acct:'+accountId+' Debit:'+debit+' Credit:'+credit+' Class:'+headerClassId);
    }

  }
  catch(e)
  {
    nlapiLogExecution('ERROR','GL Plugin Error',e);
  }
}
