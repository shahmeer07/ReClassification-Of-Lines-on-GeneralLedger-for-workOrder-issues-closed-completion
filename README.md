# NetSuite Work Order GL Class Reclassification

## Overview

This repository contains an automated class reclassification solution for Work Order transactions in NetSuite. It specifically addresses:

- Work Order Issue  
- Work Order Completion  
- Work Order Close  

The objective is to ensure that all GL impact lines inherit the Work Order header class when certain posting lines are generated without a class.

The solution evolved from an initial Custom GL Lines Plugin approach to a safer and more auditable Map/Reduce-based reclassification engine.

---

## Problem Statement

Within manufacturing workflows in NetSuite, certain GL impact lines generated from Work Order transactions may post without a class, even when the originating Work Order contains a valid header-level class.

This results in:

- Incomplete dimensional reporting  
- Distorted class-based financial analysis  
- Inconsistent margin reporting  
- Audit reconciliation challenges  

### Example Scenario

WIP – Debit 368.84 (no class)
Fully Burdened Labor – Credit 368.84 (no class)

While the originating Work Order may contain:

Class: Pass Throughs : CAP18W


The expected behavior is for all GL postings to reflect the Work Order header class.

---

## Initial Approach – Custom GL Lines Plugin

A Custom GL Lines Plugin was first implemented in an attempt to apply missing class values directly at the GL impact level during posting.

### Why It Was Attempted

The Custom GL Lines Plugin allows modification of accounting lines at posting time. Conceptually, this appeared ideal for:

- Applying missing classifications at source  
- Eliminating the need for reclassification journals  
- Correcting dimensional data in real time  

### Why It Could Not Be Used

Despite technically correct implementation logic, several structural limitations were encountered.

#### 1. Offset Lines Already Contained Class

Certain Work Order transactions automatically generate offset lines that already contain class values. Injecting class logic at the GL level introduced:

- Inconsistent behavior between original and offset lines  
- Risk of duplicating dimensional adjustments  
- Potential imbalance in classification logic  

#### 2. Null-Class Lines Could Not Be Reliably Overwritten

Some posting lines generated with blank class values:

- Did not consistently respond to class reassignment within the GL plugin  
- Behaved differently depending on transaction type (Issue vs Completion vs Close)  

This inconsistency created unacceptable accounting risk.

#### 3. Modification of Core Posting Engine

The GL Plugin modifies the NetSuite posting engine directly. Any error at this level could introduce:

- Financial misstatement risk  
- Difficult-to-trace accounting behavior  
- Increased audit complexity  

Given the risk profile and architectural implications, modifying the posting engine was deemed inappropriate for this requirement.

---

## Final Approach – Map/Reduce Reclassification Engine

Instead of modifying the posting engine, a Map/Reduce script was implemented to perform post-processing reclassification via Journal Entries.

This approach:

- Preserves NetSuite’s core posting behavior  
- Maintains audit transparency  
- Ensures financial neutrality  
- Avoids interference with manufacturing posting logic  

---

## How the Map/Reduce Solution Works

### Step 1 – Identify Transactions

The script searches for:

**Posting transactions of type:**

- Work Order Issue  
- Work Order Completion  
- Work Order Close  

**GL lines where:**

- Class is NULL  
- Created From (Work Order) class is NOT NULL  
- Posting = true  
- Mainline = false  

This ensures only valid posting lines with missing class values are targeted.

---

### Step 2 – Offset and Reapply

For each GL impact line with a blank class, the script creates a reclassification journal.

**Original Posting:**
WIP (no class) Debit 368.84


**Reclassification Journal:**


WIP (no class) Credit 368.84 ← Offset
WIP (WO header class) Debit 368.84 ← Apply


**Result:**

- Net financial impact: 0  
- Dimensional impact: corrected  
- Original transaction remains untouched  

This ensures accounting integrity while correcting classification.

---

## Safeguards Implemented

The solution includes the following protections:

- Duplicate journal prevention using transaction-based reference (`WO_RECLASS_<TransactionID>`)  
- Processing restricted to posting lines only  
- Subsidiary consistency validation  
- Zero-amount line exclusion  
- No modification of original GL transactions  
- Clear audit trace through reclassification memo  

Each generated journal entry is traceable and directly linked to the originating Work Order transaction.

---

## Architectural Comparison

| Custom GL Plugin | Map/Reduce Reclassification |
|------------------|----------------------------|
| Modifies posting engine | Leaves posting engine intact |
| Harder to audit | Fully auditable journal |
| Higher accounting risk | Financially neutral |
| Real-time engine dependency | Controlled batch execution |
| Complex debugging | Transparent and traceable |

The Map/Reduce approach ensures dimensional correction without altering NetSuite’s core accounting framework.

---

## Architectural Principle

This implementation follows a key accounting and system design principle:

> Never modify core posting logic when dimensional correction can be achieved through neutral reclassification.

The solution guarantees:

- Zero net financial movement  
- Accurate class-based reporting  
- Full audit traceability  
- Controlled and repeatable execution  

---

## Repository Structure

/GeoPlugin
Custom GL Lines Plugin implementation (initial attempt, retained for reference)

/MapReduce
Production Map/Reduce script for GL class reclassification


The `GeoPlugin` folder documents the original architectural approach and its limitations.  
The `MapReduce` folder contains the final production-ready implementation.

---

## Outcome

The final solution:

- Automatically corrects missing GL classes  
- Supports Work Order Issue, Completion, and Close  
- Preserves accounting integrity  
- Provides a clean audit trail  
- Operates safely at scale in batch mode  
