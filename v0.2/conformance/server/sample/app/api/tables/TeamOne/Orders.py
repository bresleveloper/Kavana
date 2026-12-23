# kavana:unit table:TeamOne.Orders
from kavana import db

# kavana:clause about
# Every loaf that was asked for.
Orders = db.table("TeamOne.Orders")
# kavana:end

# kavana:clause column:bread
Orders.column('"bread" REAL NOT NULL CHECK ("bread" >= 1) CHECK ("bread" <= 100)')
# kavana:end

# kavana:clause column:placed
Orders.column('"placed" TEXT NOT NULL')
# kavana:end
