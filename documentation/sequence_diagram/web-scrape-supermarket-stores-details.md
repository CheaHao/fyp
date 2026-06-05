# Web Scrape Supermarket Stores Details — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Admin
    participant UI as Admin Dashboard
    participant API as API Server
    participant Worker as Import Worker
    participant Store as Store Record

    Admin->>UI: Upload store data file
    UI->>API: Send file upload request
    API->>Worker: Queue import job
    API->>UI: Upload accepted

    Worker->>Worker: Parse & process store data
    alt Invalid or unrecognised data
        Worker->>Store: Skip unmatched records
    else Valid data
        Worker->>Store: Save store details
    end

    Worker->>API: Job completed
    UI->>Admin: Show import result
```

## Explanation

Figure 4.10 shows the sequence diagram of the Web Scrape Supermarket Stores Details use case. The Admin uploads a store data file from the Admin Dashboard. The API Server accepts the file, queues an import job, and returns an acknowledgement immediately. The Import Worker then processes the file in the background, parsing each store record. Records that cannot be matched or recognised are skipped, while valid records are saved to the Store Record. Once the job is complete, the dashboard updates to show the import result to the Admin.
