# kavana:unit table:Ratings
from kavana import db

# kavana:clause about
# What visitors thought of the book.
Ratings = db.table("Ratings")
# kavana:end

# kavana:clause column:who
Ratings.column('"who" TEXT NOT NULL CHECK (length("who") <= 30)')
# kavana:end

# kavana:clause column:stars
Ratings.column('"stars" REAL NOT NULL CHECK ("stars" >= 1) CHECK ("stars" <= 5)')
# kavana:end
