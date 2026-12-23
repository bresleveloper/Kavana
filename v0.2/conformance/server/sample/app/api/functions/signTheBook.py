# kavana:unit function:signTheBook
from kavana import db
from kavana.rules import arrived, written
from functions.countTheSignature import countTheSignature


# kavana:clause signature
def signTheBook(entry):
    entry = arrived("Entry", entry)
    # kavana:end

    # kavana:clause line:1
    row = {**entry, "added": db.now()}
    written("Entries", row)
    db.run(
        'INSERT INTO "Entries" ("name", "rating", "comment", "added") VALUES (?, ?, ?, ?)',
        [row["name"], row["rating"], row["comment"], row["added"]],
    )
    # kavana:end

    # kavana:clause line:2
    countTheSignature(entry["name"])
    # kavana:end
