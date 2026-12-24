# kavana:unit table:Leads
import unicodedata
from kavana import db
from kavana.rules import in_words

# kavana:clause about
# Everyone who filled in the contact form.
Leads = db.table("Leads")
# kavana:end

# kavana:clause column:name
Leads.column('"name" TEXT NOT NULL CHECK (length("name") >= 2) CHECK (length("name") <= 60)')


@in_words("Leads.name")
def name_in_words(value):
    letters = 0
    after_letter = False
    for sign in value:
        if sign.isalpha():
            letters += 1
            after_letter = True
        elif after_letter and unicodedata.category(sign).startswith("M"):
            continue  # a combining mark counts with the letter before it
        elif sign in " -'.":
            after_letter = False
        else:
            return False
    return letters >= 2
# kavana:end

# kavana:clause column:email
Leads.column('"email" TEXT NOT NULL')
# kavana:end

# kavana:clause column:message
Leads.column('"message" TEXT CHECK (length("message") <= 2000)')
# kavana:end

# kavana:clause column:received
Leads.column('"received" TEXT NOT NULL')
# kavana:end
