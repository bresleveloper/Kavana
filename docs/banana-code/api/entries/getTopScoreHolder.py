# kavana:unit api:getTopScoreHolder
from kavana import db


# kavana:clause about
def getTopScoreHolder():
    found = db.rows('SELECT "name", "points" FROM "Scores" ORDER BY "points" DESC, "played" ASC LIMIT 1')
    if not found:
        return None
    return found[0]
# kavana:end
