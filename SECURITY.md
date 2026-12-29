# Security

Sheet 3D has no server and no network code. A Content Security Policy in the page blocks every outgoing connection and allows only the exact scripts it was built with. Data from the table is written to the page as text, never as HTML.

A page made with `build.py` contains the whole CSV. Anyone who has the file can read all of it, including rows that are hidden at first.

To report a vulnerability, use **Report a vulnerability** on the repository's Security tab. Please do not open a public issue.
