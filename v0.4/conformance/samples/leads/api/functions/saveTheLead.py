# kavana:unit function:saveTheLead
from kavana import db
from kavana.rules import arrived, written


# kavana:clause signature
def saveTheLead(lead):
    lead = arrived("Lead", lead)
    # kavana:end

    # kavana:clause line:1
    row = {**lead, "received": db.now()}
    written("Leads", row)
    db.run(
        'INSERT INTO "Leads" ("name", "email", "message", "received") VALUES (?, ?, ?, ?)',
        [row["name"], row["email"], row["message"], row["received"]],
    )
    # kavana:end
