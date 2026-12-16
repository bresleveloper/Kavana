# kavana:unit table:Entries
from kavana import db
from kavana.rules import scan

# kavana:clause about
# Everyone who signed the guest book.
Entries = db.table("Entries")
# kavana:end

# kavana:clause column:name
Entries.column('"name" TEXT NOT NULL CHECK (length("name") >= 2) CHECK (length("name") <= 30)')
# kavana:end

# kavana:clause column:rating
Entries.column('"rating" REAL NOT NULL CHECK ("rating" >= 1) CHECK ("rating" <= 5)')
# kavana:end

# kavana:clause column:comment
Entries.column('"comment" TEXT CHECK (length("comment") <= 200)')
# kavana:end

# kavana:clause scan:comment
@scan("Entries.comment")
def comment_scan(value):
    if "javascript:" in value.lower():
        return False
    for at in range(len(value) - 1):
        if value[at] == "<" and (value[at + 1].isalpha() or value[at + 1] in "/!"):
            return False
    return True
# kavana:end

# kavana:clause column:added
Entries.column('"added" TEXT NOT NULL')
# kavana:end
