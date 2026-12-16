# kavana:unit api:getScoreboard
from kavana import db


# kavana:clause about
def getScoreboard():
    return db.rows('SELECT "player", "points" FROM "Scores" ORDER BY "points" DESC')
# kavana:end
