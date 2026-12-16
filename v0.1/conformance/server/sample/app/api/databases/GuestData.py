# kavana:unit database:GuestData
from kavana import db

# kavana:clause engine
ENGINE = "sqlite"
# kavana:end

# kavana:clause tables
TABLES = ["Entries", "Signatures"]
# kavana:end

# kavana:clause protection
# @sqlParamsOnly: every query goes through db.run or db.rows, with its values as parameters.
# kavana:end
