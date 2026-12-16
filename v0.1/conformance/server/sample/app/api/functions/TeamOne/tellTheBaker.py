# kavana:unit function:TeamOne.tellTheBaker
from kavana import db
from kavana.rules import written


# kavana:clause signature
def tellTheBaker(bread):
    # kavana:end

    # kavana:clause line:1
    row = {"bread": bread, "placed": db.now()}
    written("TeamOne.Orders", row)
    db.run(
        'INSERT INTO "TeamOne.Orders" ("bread", "placed") VALUES (?, ?)',
        [row["bread"], row["placed"]],
    )
    # kavana:end
