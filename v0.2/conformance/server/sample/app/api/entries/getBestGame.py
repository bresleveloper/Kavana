# kavana:unit api:getBestGame
from kavana import db


# kavana:clause about
def getBestGame():
    found = db.rows('SELECT "player", "points" FROM "Scores" ORDER BY "points" DESC LIMIT 1')
    return found[0] if found else None
# kavana:end
