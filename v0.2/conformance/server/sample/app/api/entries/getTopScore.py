# kavana:unit api:getTopScore
from kavana import db


# kavana:clause about
def getTopScore():
    found = db.rows('SELECT MAX("points") AS top FROM "Scores"')
    return found[0]['top'] or 0
# kavana:end
