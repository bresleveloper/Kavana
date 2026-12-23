# kavana:unit table:Scores
from kavana import db

# kavana:clause about
# The games that were played.
Scores = db.table("Scores")
# kavana:end

# kavana:clause column:player
Scores.column('"player" TEXT NOT NULL')
# kavana:end

# kavana:clause column:points
Scores.column('"points" REAL NOT NULL CHECK ("points" >= 0)')
# kavana:end

# kavana:clause column:won
Scores.column('"won" INTEGER')
# kavana:end
