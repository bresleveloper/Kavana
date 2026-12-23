# kavana:unit table:Signatures
from kavana import db

# kavana:clause about
# One row for every signing, in the order that they came.
Signatures = db.table("Signatures")
# kavana:end

# kavana:clause column:name
Signatures.column('"name" TEXT NOT NULL')
# kavana:end

# kavana:clause column:signed
Signatures.column('"signed" TEXT NOT NULL')
# kavana:end
