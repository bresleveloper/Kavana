# kavana:unit function:saveTheScore
from kavana import db
from kavana.rules import arrived, written


# kavana:clause signature
def saveTheScore(score):
    score = arrived("Score", score)
    # kavana:end

    # kavana:clause line:1
    row = {**score, "played": db.now()}
    written("Scores", row)
    db.run(
        'INSERT INTO "Scores" ("name", "points", "played") VALUES (?, ?, ?)',
        [row["name"], row["points"], row["played"]],
    )
    # kavana:end
