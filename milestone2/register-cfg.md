# Control Flow Graph — register

```mermaid
flowchart TD
    A["1-2\nReceive input"] -->|a| B{"emailVerification\nEnabled?"}

    B -->|"T"| C{"3-5\ncode missing?"}
    B -->|"F / i"| I{"15-19\nemail exists?"}

    C -->|"T / b"| E1["error:\n'code required'"]
    C -->|"F / c"| D{"6-9\nstoredHash\nin Redis?"}

    D -->|"F / d"| E2["error:\n'code expired'"]
    D -->|"T / e"| G{"10-13\nhash match?"}

    G -->|"F / f"| E3["error:\n'invalid code'"]
    G -->|"T / g"| H["14\ndelete Redis key"]

    H -->|h| Z["20-22\nCreate user\nGenerate tokens\nReturn response"]

    I -->|"T / j"| E4["error:\n'email already\nregistered'"]
    I -->|"F / k"| Z
```
