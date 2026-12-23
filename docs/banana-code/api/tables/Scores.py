# kavana:unit table:Scores
from kavana import db


# kavana:clause about
# Every finished game: who played, and how many points.
Scores = db.table("Scores")
# kavana:end

# kavana:clause column:name
Scores.column('"name" TEXT NOT NULL CHECK (length("name") >= 2) CHECK (length("name") <= 20)')
# kavana:end

# kavana:clause column:points
Scores.column('"points" REAL NOT NULL CHECK ("points" >= 0) CHECK ("points" <= 100000)')
# kavana:end

# kavana:clause column:played
Scores.column('"played" TEXT NOT NULL')
# kavana:end
