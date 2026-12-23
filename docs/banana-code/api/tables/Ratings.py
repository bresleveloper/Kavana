# kavana:unit table:Ratings
from kavana import db


# kavana:clause about
# What players thought of the game: one row for every rating.
Ratings = db.table("Ratings")
# kavana:end

# kavana:clause column:stars
Ratings.column('"stars" REAL NOT NULL CHECK ("stars" >= 1) CHECK ("stars" <= 5)')
# kavana:end

# kavana:clause column:given
Ratings.column('"given" TEXT NOT NULL')
# kavana:end
