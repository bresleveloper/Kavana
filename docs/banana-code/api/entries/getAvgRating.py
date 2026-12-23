# kavana:unit api:getAvgRating
from kavana import db


# kavana:clause about
def getAvgRating():
    found = db.rows('SELECT AVG("stars") AS average FROM "Ratings"')
    if not found:
        return None
    return found[0]['average']
# kavana:end
