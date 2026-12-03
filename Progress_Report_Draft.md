# HakiArdhi Project Progress Report (Draft)

**Student:** Michael Gichuki Muthee  
**Registration number:** C025-01-2069/2023  
**Programme:** Bachelor of Science in Information Technology  
**Reporting date:** 3 December 2026  
**Project:** Development of HakiArdhi: A Blockchain-Based Land Record Verification System

## 1. Introduction

HakiArdhi is a prototype for land-record search, transfer workflow management, landowner participation, title verification, and tamper detection. The proposal specifies a React and TypeScript frontend, a NestJS and TypeScript backend, PostgreSQL for operational records, and Hyperledger Fabric for permissioned, tamper-evident proofs. The prototype is intended to use synthetic records and is not an official land registry or title-issuing service.

This report compares the proposal objectives with the current codebase. The status statements below are based on source-code inspection; they do not claim that every feature has been run successfully in an integrated environment.

## 2. Work completed to date

The repository contains a multi-part application: a React frontend, NestJS API, Prisma data layer, and Fabric chaincode/network configuration. The backend includes parcel search and record retrieval, transfer request and approval services, document upload and hashing, title-related operations, report endpoints, and Fabric gateway calls. The chaincode defines title registration and verification, transfer initiation, owner response, document verification, registrar approval, and title version history.

The frontend contains screens for login, staff dashboard, parcel search, transfer initiation/workflow, landowner activity, audit/tamper review, a USSD simulator, and a printable title certificate. Some pages use backend services; other displayed values and interactions remain demonstrations. The distinction is recorded in the comparison below.

## 3. Objectives compared with current implementation

| Proposal objective | Evidence in codebase | Progress assessment |
|---|---|---|
| Land search and report generation | Parcel search and detail APIs; a land-search report service/endpoint returns parcel, ownership, inspection, and recent transaction data. | **Partly implemented.** Search and a report-shaped response exist. Unique report references, QR-backed verification, and all proposed search fields (such as cautions, restrictions, charges, and clearance references) are not yet demonstrated as complete. |
| Smart-contract controlled transfer workflow | Chaincode methods cover initiation, owner response, document verification, approval/rejection, and title history. Backend Fabric service exposes corresponding operations; PostgreSQL transfer/approval services also exist. | **Substantially implemented in code; integration needs verification.** Confirm that each step updates PostgreSQL and Fabric consistently, uses the intended caller identity, and handles rejection and errors correctly. |
| Landowner Portal | Landowner page and backend operations for owner parcels, transfer requests, and approval are present. | **Partly implemented.** The backend data path exists, but confirm the page is fully connected and that a logged-in owner can only access their own parcels and requests. |
| USSD service | A frontend USSD interaction simulator exists; chaincode/backend include a confirmation method that can identify USSD as the channel. | **Simulation/prototype stage.** The simulator does not establish a live operator session. A gateway callback/service, PIN verification, replay protection, and integration with the actual consent endpoint remain to be completed or documented as out of scope. |
| Title versioning | Prisma ownership records contain title version fields; chaincode archives superseded title and increments the new active version; backend has title generation and approval operations. | **Partly implemented.** Verify that one approved transfer changes both database and ledger versions and that the buyer/owner/title fields remain consistent. |
| Reports and title verification | Land-search and transfer-report service methods/endpoints, tamper-check operations, Fabric hash verification/history, and a certificate screen are present. | **Partly implemented.** There is report and verification logic in code, but verification reports, audit report completeness, generated unique QR codes, and a fully data-bound certificate need confirmation. |
| Role-controlled access and security | Authentication/session code and role data exist; Fabric connections are configured for land officer, verification officer, and registrar identities. | **Needs review and evidence.** Authentication is present, but check every protected controller for server-side authentication and role authorization. Frontend navigation alone is not access control. |
| Testing and evaluation | Test configuration and test files are present in the repository. | **Evidence still needed.** Record actual test execution/results and demonstrate the core success, rejection, unauthorized-access, versioning, and tamper-detection scenarios. This report does not state tests were run. |

## 4. Current achievements

1. Established the main application architecture and source-code structure for the web frontend, API, relational data model, and blockchain component.
2. Defined PostgreSQL entities for users, landowners, parcels, ownership, transaction history, supporting documents, inspection logs, request logs, and sessions.
3. Implemented code paths for parcel searching and retrieval, transfer requests, owner and officer approvals, report data retrieval, title operations, and blockchain communication.
4. Implemented chaincode workflow rules and title-version history operations.
5. Built screens that make the intended staff, landowner, audit, title, and USSD user flows visible for demonstration.

## 5. Gaps and next work

The priority is to demonstrate one complete, repeatable scenario using synthetic data: search a parcel; initiate a transfer; record owner approval or rejection; verify documents; approve or reject as registrar; update the active title version; generate the resulting report/certificate; and check the database record against Fabric. Capture the database state, ledger result, and user-facing result at each step.

After that, complete these items:

1. **Integration and consistency:** Ensure PostgreSQL and Fabric changes have clear failure handling so one is not treated as successful when the other failed. Confirm hashes use one canonical serialization of the approved record fields.
2. **Authorization:** Apply and verify backend guards/role checks for land officer, landowner, verification officer, registrar, and administrator operations. Validate that owner actions are tied to the authenticated owner's identity.
3. **Report and QR flow:** Generate stable report/certificate IDs and actual QR codes that resolve to a verification endpoint. Return real statuses such as valid, altered, superseded, revoked, under transfer, or not found.
4. **USSD scope:** Either integrate a USSD gateway/sandbox and secure consent callback, or clearly label the feature as a simulator in the final scope and evaluation.
5. **Data completeness:** Review the proposal's search fields (cautions, restrictions, charges, clearance references) against the schema and report output; add missing synthetic fields if they remain in scope.
6. **Audit and dashboard:** Ensure displayed activity, ledger health, transaction counts, and audit entries are backed by current data or explicitly marked as illustrative.
7. **Quality and evaluation:** Run and record unit, API/integration, and end-to-end checks; measure the functional and non-functional requirements stated in the proposal; include screenshots and sample outputs in the final report.
8. **Code review:** Inspect report lookups, state transitions, validation, generated IDs, exception handling, and user-data handling. For example, the transfer-history service contains a conditional that appears to assign an empty string to its parcel parameter instead of comparing it; verify and correct this before relying on that report endpoint.

## 6. System design placement in the academic report

The supplied proposal already has **Chapter Three: Methodology**, with **3.3 Requirement Analysis**, **3.4 System Architecture**, **3.5 User Interface Design**, and **3.6 Database Design**. Add the detailed system design immediately after the requirements section, before implementation details. A suitable arrangement is:

### If retaining the proposal's current chapter structure

Place the design material within Chapter Three by expanding **3.4 System Architecture** and inserting the following subsections before the existing UI and database sections. Renumber the later sections and update the table of contents:

- **3.4 System Design** (short introduction and design goals)
- **3.4.1 System architecture diagram** (React client, NestJS API, PostgreSQL, Fabric network, and USSD gateway/simulator)
- **3.4.2 Use-case diagram and actor descriptions** (land officer, landowner, verification officer, registrar, administrator, public verifier)
- **3.4.3 Data-flow diagram / context diagram** (search, transfer, owner response, approvals, verification)
- **3.4.4 Transfer sequence diagram** (show web/API/database/Fabric interactions and approval order)
- **3.4.5 Database design** (ER diagram and explanation of the principal entities)
- **3.4.6 Blockchain and smart-contract design** (on-chain/off-chain data boundary, transaction functions, roles/policies, hash construction)
- **3.4.7 User-interface designs** (role-specific screen mockups and USSD menu)
- **3.4.8 Security and privacy design** (authentication, authorization, personal-data minimization, document handling)

Then place implementation progress in a separate **Progress Report** or, in the final project report, a later chapter titled **System Implementation**. Do not put implementation screenshots in the proposal's architecture explanation without describing what the design is intended to do.

### Suggested final-report structure

If the department permits a fuller final report, a clear sequence is: Chapter One – Introduction; Chapter Two – Literature Review; Chapter Three – Methodology and Requirements; **Chapter Four – System Analysis and Design**; **Chapter Five – System Implementation and Testing**; Chapter Six – Results, Discussion, Conclusion, and Recommendations. Follow the supervisor/department template if it prescribes different chapter numbering.

## 7. Conclusion

The project has progressed from proposal into a multi-layer software prototype. Code is present for key parts of parcel search, transfer workflow, title versioning, reporting, tamper checks, and Fabric interaction. The remaining work is to verify and document complete end-to-end behavior, close security and data-consistency gaps, finish report/QR and USSD requirements or refine their scope, and produce test evidence. The system design should be documented after requirements analysis and before the implementation progress/results section.

---

**Evidence note:** This draft was prepared by comparing the submitted proposal text with a source-code inventory and selected code paths. It has not been validated through a running application, live PostgreSQL database, or live Fabric network. Update the progress labels after a successful demonstration and add test dates/results before submitting this report.
