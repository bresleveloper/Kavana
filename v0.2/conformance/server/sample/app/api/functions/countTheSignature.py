# kavana:unit function:countTheSignature
from kavana import db
from kavana.rules import written


# kavana:clause signature
def countTheSignature(name):
    # kavana:end

    # kavana:clause line:1
    row = {"name": name, "signed": db.now()}
    written("Signatures", row)
    db.run(
        'INSERT INTO "Signatures" ("name", "signed") VALUES (?, ?)',
        [row["name"], row["signed"]],
    )
    # kavana:end
