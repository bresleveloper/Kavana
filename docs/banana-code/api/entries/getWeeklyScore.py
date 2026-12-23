# kavana:unit api:getWeeklyScore
from datetime import datetime, timedelta, timezone

from kavana import db


# kavana:clause about
def getWeeklyScore():
    today = datetime.now(timezone.utc).date()
    # Monday is 0 and Sunday is 6 in Python, so this counts the days since the last Sunday.
    since_sunday = (today.weekday() + 1) % 7
    start = today - timedelta(days=since_sunday)
    found = db.rows(
        'SELECT MAX("points") AS top FROM "Scores" WHERE "played" >= ?',
        [start.isoformat()],
    )
    return found[0]['top']
# kavana:end
