# kavana:unit database:TeamOne.BakeryData
from kavana import db

# kavana:clause engine
ENGINE = "sqlite"
# kavana:end

# kavana:clause tables
TABLES = ["TeamOne.Orders"]
# kavana:end

# kavana:clause protection
# @sqlParamsOnly: every query goes through db.run or db.rows, with its values as parameters.
# kavana:end
