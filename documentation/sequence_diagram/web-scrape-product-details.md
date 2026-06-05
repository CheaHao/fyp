# Web Scrape Product Details — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Admin
    participant UI as Admin Dashboard
    participant API as API Server
    participant Worker as Scrape Worker
    participant Retailer as Retailer Website
    participant Store as Product Store

    Admin->>UI: Trigger scrape job
    UI->>API: Send scrape request
    API->>Worker: Queue scrape job

    Worker->>Retailer: Fetch product pages
    Retailer->>Worker: Return product data

    Worker->>Worker: Match products

    alt Product matched
        Worker->>Store: Update price records
    else No match found
        Worker->>Store: Stage as pending review
    end

    Worker->>API: Job completed
    API->>UI: Scrape complete
    UI->>Admin: Show job result
```

## Explanation

Figure 4.6 shows the sequence diagram of the Web Scrape Product Details use case. The Admin triggers a scrape job from the Admin Dashboard. The API Server queues the job and hands it off to the Scrape Worker, which fetches product pages directly from the retailer website.

Once the product data is returned, the worker attempts to match each item against existing records. If a match is found, the price records in the Product Store are updated. If no match is found, the product is staged as pending for admin review. Once all products are processed, the worker reports completion back to the API Server, which updates the dashboard to show the job result.
