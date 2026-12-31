/* =====================================================================
   Sample projects. The review findings and notes shipped with them are
   sample data written for the demo: no agent produced them live.
   ===================================================================== */
const SAMPLES = {
  banana: {
    title: 'Banana Disco',
    blurb: 'Two webparts that talk through an interface.',
    active: 'banana.kav',
    files: {
      'site.kav': `// Banana Disco: the first program in every Kavana tutorial.
// The lines that start with @ pick the technology. Everything else describes the site.
@vue @python @tailwind
website BananaDisco {

    theme {
        primary:    #FFD93D
        accent:     #FF6B6B
        background: #1B1B2F
        text:       #F7F7FF
        font:       "Rubik"
        radius:     16
        mood: {
            human:  "fun and bouncy, old arcade at night",
            intent: "Playful and bouncy, like a retro arcade at midnight.",
            agent:  "Rounded shapes, chunky buttons, short springy motion."
        }
    }

    layout {
        WebpartsCommon.Navbar(brand: "Banana Disco", links: [Home, About])
        body
        WebpartsCommon.Footer(text: "Built from one page of Kavana.")
    }

    page Home at "/" {
        WebpartsCommon.Hero(title: "The Dancing Banana", subtitle: "Press the arrows. Watch it move.")
        var banana = Banana()
        Arrows(controls: banana)
    }

    page About at "/about" {
        WebpartsCommon.Heading(text: "Why a banana?")
        WebpartsCommon.TextBlock(text: "Because every new language needs a silly first program.")
        WebpartsCommon.Button(label: "Back to the dance floor", target: Home)
    }
}
`,
      'banana.kav': `// The contract between whoever sends arrow presses and whoever reacts to them.
interface I_ArrowControl "Directional control, like the arrow keys on a keyboard." {
    pressUp(duration: ms)     "Up was pressed and released. duration is how long it was held."
    pressDown(duration: ms)
    pressLeft(duration: ms)
    pressRight(duration: ms)
}

// A webpart is a function: it builds one piece of the page and hands it back.
// This one has more than one line, so it gives the banana a name and ends with return.
// Every description is three lines: what the human said, what it means, what the agent added.
webpart Banana() implements I_ArrowControl {
    var banana = new webpart({
        human:  "a cute banana standing on a little stage, moving a bit when idle",
        intent: "A cheerful cartoon banana standing on a small round stage. It sways gently when nothing is happening.",
        agent:  "One drawing with a smiling face, about a third as tall as the stage. The sway is a slow three second loop."
    })

    on pressUp(duration) => {
        human:  "jump! longer press, higher jump",
        intent: "The banana jumps. The longer the press, the higher the jump.",
        agent:  "From a small hop up to almost the top of the stage."
    }
    on pressDown(duration) => {
        human:  "duck",
        intent: "The banana ducks down, then pops back up.",
        agent:  "It squashes to half its height for a moment."
    }
    on pressLeft(duration) => {
        human:  "step left",
        intent: "The banana takes one dance step to the left.",
        agent:  "It stops at the edge of the stage."
    }
    on pressRight(duration) => {
        human:  "step right",
        intent: "The banana takes one dance step to the right.",
        agent:  "It stops at the edge of the stage."
    }

    return banana
}

// The arrows do not know about bananas. They only know the contract.
webpart Arrows(controls: I_ArrowControl) {
    var pad = new webpart({
        human:  "4 arrow buttons like on a keyboard, real keys should work too",
        intent: "Four arrow buttons arranged like the arrow keys on a keyboard. The physical arrow keys work too.",
        agent:  "Up sits above down, with left and right beside down, as on a keyboard.",
        agent:  "Round buttons. A held button looks pressed."
    })

    when {
        human:  "up arrow let go",
        intent: "The up arrow is released. duration is how long it was held.",
        agent:  "Counted from the moment the button or key goes down until it comes up."
    } => controls.pressUp(duration)
    when {
        human:  "down arrow let go",
        intent: "The down arrow is released. duration is how long it was held.",
        agent:  "Counted the same way as for the up arrow."
    } => controls.pressDown(duration)
    when {
        human:  "left arrow let go",
        intent: "The left arrow is released. duration is how long it was held.",
        agent:  "Counted the same way as for the up arrow."
    } => controls.pressLeft(duration)
    when {
        human:  "right arrow let go",
        intent: "The right arrow is released. duration is how long it was held.",
        agent:  "Counted the same way as for the up arrow."
    } => controls.pressRight(duration)

    return pad
}
`
    },
    notes: {
      'webpart:Arrows/signature': { by: 'agent', date: '2026-12-08', text: 'Arrows takes one value, controls. It never names the banana: any webpart that implements I_ArrowControl can be passed in. That is why the same arrows could steer something else tomorrow without changing a line here.' },
      'page:Home/composition': { by: 'agent', date: '2026-12-08', text: 'Three things appear on this page, top to bottom. The banana gets a name (var banana) only so that the next line can hand it to the arrows. Without the name there would be nothing to connect.' }
    },
    review: {
      verdict: 'ready', by: 'agent', date: '2026-12-08', summary: 'Everything here can be planned. Each description says what appears and what it does.',
      units: { site: { effort: 2 }, 'page:Home': { effort: 1 }, 'page:About': { effort: 1 }, 'interface:I_ArrowControl': { effort: 1 }, 'webpart:Banana': { effort: 3 }, 'webpart:Arrows': { effort: 3 } },
      findings: []
    }
  },

  'banana-pre-review': {
    title: 'Banana Game (before review)',
    blurb: 'A game with a server, as a person wrote it: every description is the human words only.',
    active: 'game.kav',
    files: {
      'site.kav': `// Banana Disco: the first program in every Kavana tutorial, and its second stage: a game with a server.
// The lines that start with @ pick the technology. Everything else describes the site.
@vue @python @tailwind
website BananaDisco {

    theme {
        primary:    #FFD93D
        accent:     #FF6B6B
        background: #1B1B2F
        text:       #F7F7FF
        font:       "Rubik"
        radius:     16
        mood: "fun and bouncy, old arcade at night"
    }

    layout {
        WebpartsCommon.Navbar(brand: "Banana Disco", links: [Home, Play, About])
        body
        WebpartsCommon.Footer(text: "Built from one page of Kavana.")
    }

    page Home at "/" {
        WebpartsCommon.Hero(title: "The Dancing Banana", subtitle: "Press the arrows. Watch it move.")
        var banana = Banana()
        Arrows(controls: banana)
    }

    // The game. The three webparts talk through two interfaces: the game tells the popup that it ended,
    // and both tell the strip that its numbers are old.
    page Play at "/play" {
        WebpartsCommon.Heading(text: "The Banana Walks Home")
        var board = ScoreBoard()
        var popup = GameOver(board: board)
        BananaWalk(after: popup, board: board)
    }

    page About at "/about" {
        WebpartsCommon.Heading(text: "Why a banana?")
        WebpartsCommon.TextBlock(text: "Because every new language needs a silly first program.")
        WebpartsCommon.Button(label: "Back to the dance floor", target: Home)
    }
}
`,
      'game.kav': `// The second stage of the banana: a small game, and a server that keeps the scores and the ratings.
// Data reaches the browser in two ways here. The strip above the game asks the entries of the api block.
// The popup after a game only says in words what it shows, and the review writes an entry for it.

data Score {
    name:   text
    points: number
}

@sqlite
database BananaData {
    table Scores "Every finished game: who played, and how many points." {
        @min(2) @max(20)
        name:   text    "The name the player chose before the game."

        @min(0) @max(100000)
        points: number  "The points of that game."

        played: date    "When the game ended."
    }

    // A table with @restApi can be read and written from the browser, row by row.
    @restApi
    table Ratings "What players thought of the game: one row for every rating." {
        @min(1) @max(5)
        stars: number  "How many stars the player gave, from one to five."

        given: date    "When the rating was given."
    }
}

function saveTheScore(score: Score) {
    Scores.add(score, played: now)
}

// What the browser may ask about the scores and the ratings. An entry only reads.
@restApi
api {
    getTopScore()
    getAvgRating()
    getWeeklyScore("the highest score since last Sunday")
}

interface I_GameEnd "What a game says when it is over." {
    gameOver(points: number, name: text)  "A game ended and its score was saved. points is its score, name is who played."
}

interface I_Board "Something that shows numbers of the scores and the ratings." {
    changed()  "A score or a rating was saved, so the numbers on show are old."
}

webpart ScoreBoard() implements I_Board {
    var strip = new webpart("a thin strip with three numbers and a small label under each: the highest score ever {getTopScore}, the highest of this week {getWeeklyScore}, and the average rating in stars {getAvgRating}")

    on changed() => "ask the three numbers again"

    return strip
}

webpart BananaWalk(after: I_GameEnd, board: I_Board) {
    var game = new webpart("a side view game: the banana walks along a road that scrolls by itself, jumps over crates and puddles, and gets points for landing on the heads of monkeys that walk toward it. Before a game it asks for the name of the player and offers a random funny one. Three hits end the game, and after it a key or a tap starts a new one")

    when "a game ended; score is the name of the player and the points of that game" => saveTheScore(score)

    when "the server answered that the score was saved; points and name are of that game" => {
        after.gameOver(points, name)
        board.changed()
    }

    return game
}

webpart GameOver(board: I_Board) implements I_GameEnd {
    var popup = new webpart("a popup that stays hidden until a game ends, with five stars to rate the game and a button that closes it")

    on gameOver(points, name) => "open the popup: the points of this game, and the highest score ever with the name of who holds it"

    when "a star was clicked, and that many stars were saved as a new row of {Ratings}" => board.changed()

    return popup
}
`,
      'banana.kav': `// The contract between whoever sends arrow presses and whoever reacts to them.
interface I_ArrowControl "Directional control, like the arrow keys on a keyboard." {
    pressUp(duration: ms)     "Up was pressed and released. duration is how long it was held."
    pressDown(duration: ms)
    pressLeft(duration: ms)
    pressRight(duration: ms)
}

// A webpart is a function: it builds one piece of the page and hands it back.
// This one has more than one line, so it gives the banana a name and ends with return.
// Every description starts as plain words. The review adds what they mean and what was decided.
webpart Banana() implements I_ArrowControl {
    var banana = new webpart("a cute banana standing on a little stage, moving a bit when idle")

    on pressUp(duration) => "jump! longer press, higher jump"
    on pressDown(duration) => "duck"
    on pressLeft(duration) => "step left"
    on pressRight(duration) => "step right"

    return banana
}

// The arrows do not know about bananas. They only know the contract.
webpart Arrows(controls: I_ArrowControl) {
    var pad = new webpart("4 arrow buttons like on a keyboard, real keys should work too")

    when "up arrow let go" => controls.pressUp(duration)
    when "down arrow let go" => controls.pressDown(duration)
    when "left arrow let go" => controls.pressLeft(duration)
    when "right arrow let go" => controls.pressRight(duration)

    return pad
}
`
    },
    notes: {},
    review: null
  },

  'banana-post-review': {
    title: 'Banana Game (after review)',
    blurb: 'The same game after a real review wrote intent and agent lines into game.kav.',
    active: 'game.kav',
    files: {
      'site.kav': `// Banana Disco: the first program in every Kavana tutorial, and its second stage: a game with a server.
// The lines that start with @ pick the technology. Everything else describes the site.
@vue @python @tailwind
website BananaDisco {

    theme {
        primary:    #FFD93D
        accent:     #FF6B6B
        background: #1B1B2F
        text:       #F7F7FF
        font:       "Rubik"
        radius:     16
        mood: {
            human:  "fun and bouncy, old arcade at night",
            intent: "Playful and bouncy, like a retro arcade at midnight.",
            agent:  "Rounded shapes, chunky buttons, short springy motion."
        }
    }

    layout {
        WebpartsCommon.Navbar(brand: "Banana Disco", links: [Home, Play, About])
        body
        WebpartsCommon.Footer(text: "Built from one page of Kavana.")
    }

    page Home at "/" {
        WebpartsCommon.Hero(title: "The Dancing Banana", subtitle: "Press the arrows. Watch it move.")
        var banana = Banana()
        Arrows(controls: banana)
    }

    // The game. The three webparts talk through two interfaces: the game tells the popup that it ended,
    // and both tell the strip that its numbers are old.
    page Play at "/play" {
        WebpartsCommon.Heading(text: "The Banana Walks Home")
        var board = ScoreBoard()
        var popup = GameOver(board: board)
        BananaWalk(after: popup, board: board)
    }

    page About at "/about" {
        WebpartsCommon.Heading(text: "Why a banana?")
        WebpartsCommon.TextBlock(text: "Because every new language needs a silly first program.")
        WebpartsCommon.Button(label: "Back to the dance floor", target: Home)
    }
}
`,
      'game.kav': `// The second stage of the banana: a small game, and a server that keeps the scores and the ratings.
// Data reaches the browser in two ways here. The strip above the game asks the entries of the api block.
// The popup after a game only says in words what it shows, and the review writes an entry for it.

data Score {
    name:   text
    points: number
}

@sqlite
database BananaData {
    table Scores "Every finished game: who played, and how many points." {
        //review agent comment - Letters of any language, digits, spaces and the signs . ' - _
        @regex("[^\\x00-\\x1F!-&(-,/:-@\\[-^\\x60{-\\x7F]+")
        @min(2) @max(20)
        name:   text    "The name the player chose before the game."

        @min(0) @max(100000)
        points: number  "The points of that game."

        played: date    "When the game ended."
    }

    // A table with @restApi can be read and written from the browser, row by row.
    @restApi
    table Ratings "What players thought of the game: one row for every rating." {
        @min(1) @max(5)
        stars: number  "How many stars the player gave, from one to five."

        given: date    "When the rating was given."
    }
}

function saveTheScore(score: Score) {
    Scores.add(score, played: now)
}

// What the browser may ask about the scores and the ratings. An entry only reads.
@restApi
api {
    getTopScore({
        intent: "One number: the largest value of {Scores.points} over all rows of {Scores}, or 0 when {Scores} has no rows."
    })
    getAvgRating({
        intent: "One number: the average of the values of {Ratings.stars} over all rows of {Ratings}, or 0 when {Ratings} has no rows.",
        agent:  "Given with one digit after the decimal point, such as 4.3."
    })
    getWeeklyScore({
        human:  "the highest score since last Sunday",
        intent: "One number: the largest value of {Scores.points} over the rows of {Scores} whose {Scores.played} is on or after last Sunday, or 0 when there is no such row.",
        agent:  "Last Sunday is the most recent Sunday, today included, at 00:00 of the server's clock."
    })
}

interface I_GameEnd "What a game says when it is over." {
    gameOver(points: number, name: text)  "A game ended and its score was saved. points is its score, name is who played."
}

interface I_Board "Something that shows numbers of the scores and the ratings." {
    changed()  "A score or a rating was saved, so the numbers on show are old."
}

webpart ScoreBoard() implements I_Board {
    var strip = new webpart({
        human:  "a thin strip with three numbers and a small label under each: the highest score ever {getTopScore}, the highest of this week {getWeeklyScore}, and the average rating in stars {getAvgRating}",
        intent: "A thin strip with three numbers, each with a small label under it: the highest score ever from {getTopScore}, the highest score of this week from {getWeeklyScore}, and the average rating in stars from {getAvgRating}.",
        agent:  "Labels: Best ever, Best this week, Average stars."
    })

    on changed() => {
        human:  "ask the three numbers again",
        intent: "When the board is told that its numbers are old, it asks {getTopScore}, {getWeeklyScore} and {getAvgRating} again and shows the new numbers.",
        agent:  ""
    }

    return strip
}

webpart BananaWalk(after: I_GameEnd, board: I_Board) {
    var game = new webpart({
        human:  "a side view game: the banana walks along a road that scrolls by itself, jumps over crates and puddles, and gets points for landing on the heads of monkeys that walk toward it. Before a game it asks for the name of the player and offers a random funny one. Three hits end the game, and after it a key or a tap starts a new one",
        intent: "A side-view game: the banana runs along a road that scrolls by itself, jumps over crates and puddles, and gets points for landing on the heads of monkeys walking toward it. Before a game the player types a name, or takes a random funny one; three hits end the game, and a key or a tap starts a new one.",
        agent:  "The up arrow or the space bar jumps; a tap on the screen jumps too.",
        agent:  "Each monkey landed on gives 10 points; a crate, a puddle or a monkey that touches the banana is a hit.",
        agent:  "The name box starts with one random funny name from a list of ten fixed names."
    })

    when {
        human:  "a game ended; score is the name of the player and the points of that game",
        intent: "When a game ends, its score, the name of the player and the points of that game, is sent to the server with {saveTheScore} to be saved.",
        agent:  ""
    } => saveTheScore(score)

    when {
        human:  "the server answered that the score was saved; points and name are of that game",
        intent: "When the server answers that the score was saved, the game tells the popup the points and the name of that game, and tells the board that its numbers are old.",
        agent:  ""
    } => {
        after.gameOver(points, name)
        board.changed()
    }

    return game
}

webpart GameOver(board: I_Board) implements I_GameEnd {
    var popup = new webpart({
        human:  "a popup that stays hidden until a game ends, with five stars to rate the game and a button that closes it",
        intent: "A popup that stays hidden until a game ends. It shows five stars for rating the game, and a button that closes the popup.",
        agent:  "Clicking a star fills it and every star to its left.",
        agent:  "The button is labelled Close."
    })

    on gameOver(points, name) => {
        human:  "open the popup: the points of this game, and the highest score ever with the name of who holds it",
        intent: "Opens the popup, which shows the points of this game and the highest score ever with the name of the player who holds it, from {getBestGame}.",
        agent:  ""
    }

    when {
        human:  "a star was clicked, and that many stars were saved as a new row of {Ratings}",
        intent: "When a star is clicked, a row with that many stars and today's date is added to {Ratings}, and the board is told that its numbers are old once the row is saved.",
        agent:  ""
    } => board.changed()

    return popup
}

api {
    //review agent comment - written for webpart:GameOver
    getBestGame({
        intent: "One row of {Scores} with the highest {Scores.points}, giving its {Scores.name} and {Scores.points}; nothing comes back when {Scores} has no rows.",
        agent:  "When two rows have the same points, the one saved first comes back."
    })
}
`,
      'banana.kav': `// The contract between whoever sends arrow presses and whoever reacts to them.
interface I_ArrowControl "Directional control, like the arrow keys on a keyboard." {
    pressUp(duration: ms)     "Up was pressed and released. duration is how long it was held."
    pressDown(duration: ms)
    pressLeft(duration: ms)
    pressRight(duration: ms)
}

// A webpart is a function: it builds one piece of the page and hands it back.
// This one has more than one line, so it gives the banana a name and ends with return.
// Every description is three lines: what the human said, what it means, what the agent added.
webpart Banana() implements I_ArrowControl {
    var banana = new webpart({
        human:  "a cute banana standing on a little stage, moving a bit when idle",
        intent: "A cheerful cartoon banana standing on a small round stage. It sways gently when nothing is happening.",
        agent:  "One drawing with a smiling face, about a third as tall as the stage. The sway is a slow three second loop."
    })

    on pressUp(duration) => {
        human:  "jump! longer press, higher jump",
        intent: "The banana jumps. The longer the press, the higher the jump.",
        agent:  "From a small hop up to almost the top of the stage."
    }
    on pressDown(duration) => {
        human:  "duck",
        intent: "The banana ducks down, then pops back up.",
        agent:  "It squashes to half its height for a moment."
    }
    on pressLeft(duration) => {
        human:  "step left",
        intent: "The banana takes one dance step to the left.",
        agent:  "It stops at the edge of the stage."
    }
    on pressRight(duration) => {
        human:  "step right",
        intent: "The banana takes one dance step to the right.",
        agent:  "It stops at the edge of the stage."
    }

    return banana
}

// The arrows do not know about bananas. They only know the contract.
webpart Arrows(controls: I_ArrowControl) {
    var pad = new webpart({
        human:  "4 arrow buttons like on a keyboard, real keys should work too",
        intent: "Four arrow buttons arranged like the arrow keys on a keyboard. The physical arrow keys work too.",
        agent:  "Up sits above down, with left and right beside down, as on a keyboard.",
        agent:  "Round buttons. A held button looks pressed."
    })

    when {
        human:  "up arrow let go",
        intent: "The up arrow is released. duration is how long it was held.",
        agent:  "Counted from the moment the button or key goes down until it comes up."
    } => controls.pressUp(duration)
    when {
        human:  "down arrow let go",
        intent: "The down arrow is released. duration is how long it was held.",
        agent:  "Counted the same way as for the up arrow."
    } => controls.pressDown(duration)
    when {
        human:  "left arrow let go",
        intent: "The left arrow is released. duration is how long it was held.",
        agent:  "Counted the same way as for the up arrow."
    } => controls.pressLeft(duration)
    when {
        human:  "right arrow let go",
        intent: "The right arrow is released. duration is how long it was held.",
        agent:  "Counted the same way as for the up arrow."
    } => controls.pressRight(duration)

    return pad
}
`
    },
    notes: {},
    review: {
      "verdict": "ready",
      "by": "agent",
      "date": "2026-12-16",
      "summary": "The site, the game and the server are clear. Every waiting description has its intent line, and the popup gets one new entry, getBestGame, for the best game with its name. One question is open: who may change or delete a rating.",
      "units": {
        "site": {
          "effort": 3
        },
        "page:Home": {
          "effort": 1
        },
        "page:Play": {
          "effort": 1
        },
        "page:About": {
          "effort": 1
        },
        "interface:I_ArrowControl": {
          "effort": 1
        },
        "webpart:Banana": {
          "effort": 3
        },
        "webpart:Arrows": {
          "effort": 3
        },
        "data:Score": {
          "effort": 1
        },
        "database:BananaData": {
          "effort": 1
        },
        "table:Scores": {
          "effort": 3
        },
        "table:Ratings": {
          "effort": 1
        },
        "function:saveTheScore": {
          "effort": 1
        },
        "api:getTopScore": {
          "effort": 2
        },
        "api:getAvgRating": {
          "effort": 2
        },
        "api:getWeeklyScore": {
          "effort": 2
        },
        "api:getBestGame": {
          "effort": 2
        },
        "interface:I_GameEnd": {
          "effort": 1
        },
        "interface:I_Board": {
          "effort": 1
        },
        "webpart:ScoreBoard": {
          "effort": 3
        },
        "webpart:BananaWalk": {
          "effort": 3
        },
        "webpart:GameOver": {
          "effort": 3
        }
      },
      "findings": [
        {
          "id": "f1",
          "at": "table:Ratings/about",
          "kind": "mismatch",
          "level": "question",
          "message": "The Ratings table has a REST API with no @auth, so anyone who reaches the server can add, change and delete every rating, and the average follows them.",
          "question": "Should anyone be able to change or delete a rating, or should a rating only be added? If nobody answers, it stays open as written."
        }
      ]
    }
  },

  studio: {
    title: 'Studio Noa (company site)',
    blurb: 'A form with two callbacks, a service, a database and an admin page.',
    active: 'backend.kav',
    files: {
      'site.kav': `// A small company site for an architecture studio.

// Who may enter the Admin page. A role is declared once, by name.
role Owner "The owner of the studio."

@vue @python @tailwind
@lang("en")
website StudioNoa {

    theme {
        primary:     #2F5D50
        accent:      #D9A441
        background:  #FAF7F2
        surface:     #FFFFFF
        text:        #1F2A28
        font:        "Inter"
        headingFont: "Fraunces"
        radius:      10
        mood: {
            human:  "calm and warm, like a gallery, lots of air",
            intent: "Calm, warm and precise. Lots of white space, like a gallery.",
            agent:  "Large margins, thin lines, photographs do the talking."
        }
    }

    layout {
        WebpartsCommon.Navbar(brand: "Studio Noa", links: [Home, Projects, About, Contact])
        body
        WebpartsCommon.Footer(text: "Studio Noa Architects, Haifa", links: [Projects, Contact])
    }

    page Home at "/" {
        WebpartsCommon.Hero(
            title: "Homes that feel like you",
            subtitle: "A small architecture studio in Haifa.",
            image: {
                human:  "a bright living room with a big window to the sea",
                intent: "A bright living room with a large window facing the sea.",
                agent:  "A wide photograph, daylight, no people."
            },
            cta: "See our work",
            target: Projects
        )
        WebpartsCommon.Features(title: "What we do", items: services, columns: 3)
        WebpartsCommon.Testimonials(title: "Clients say", items: quotes)
        ClientLogos()
        WebpartsCommon.CallToAction(title: "Planning a home?", button: "Talk to us", target: Contact)
    }

    page Projects at "/projects" {
        WebpartsCommon.Heading(text: "Selected projects")
        // rows x columns, a limit, and a reference to the list
        WebpartsCommon.Cards(items: projects, rows: 2, columns: 3, limit: 6)
    }

    page About at "/about" {
        WebpartsCommon.Section(title: "The studio") {
            WebpartsCommon.TextBlock(text: "We are four architects who believe a good plan starts with a long conversation.")
            WebpartsCommon.Stats(items: numbers)
        }
        WebpartsCommon.Team(title: "The team", members: team, columns: 4)
    }

    page Contact at "/contact" {
        WebpartsCommon.Columns(count: 2) {
            // The form can send exactly the fields of Lead, nothing else.
            // Both callbacks get the filled form and run at the same time.
            WebpartsCommon.Form(
                title: "Tell us about your project",
                collects: Lead,
                callbacks: [emailTheOwner, saveTheLead],
                thanks: "Thank you. We will write back within two days."
            )
            WebpartsCommon.Map(address: "12 HaNamal St, Haifa")
        }
    }

    // The history of everything that came in through the form. Only the owner may open it.
    @auth(Owner, {
        human:  "a user name and a password",
        intent: "The owner signs in with a user name and a password."
    })
    page Admin at "/admin" {
        WebpartsCommon.Heading(text: "Leads")
        webpart({
            human:  "a table of everyone who wrote to us, the newest first",
            intent: "A table with one row for each lead of {Leads} that {getLeads} gives, in the same order: when it came in, the name, the e-mail and the message.",
            agent:  "When there is no lead yet, one line says so."
        })
    }
}
`,
      'webparts.kav': `// A webpart with one line inside hands back that line. No return needed.
webpart ClientLogos() {
    webpart({
        human:  "a thin strip of client logos that slides slowly",
        intent: "A narrow strip of client logos that moves slowly from right to left and stops while the mouse is over it.",
        agent:  "Grey logos on one line, in an endless loop."
    })
}
`,
      'backend.kav': `// What the contact form collects.
data Lead {
    name:    text
    email:   email
    message: text?
}

// Where the leads are kept. Each column says what it is for.
@sqlite
database StudioData {
    table Leads "Everyone who filled in the contact form." {
        //review agent comment - Letters of any language, spaces, hyphens, apostrophes and dots.
        @regex("[^\\x00-\\x1F!-&(-,/-@\\[-\\x60{-\\x7F]+")
        @min(2) @max(60)
        @secCol({
            human:  "really a normal name of a person",
            intent: "Only letters of any language, spaces, hyphens, apostrophes and dots, with at least two letters. No digits and no other signs.",
            agent:  "A letter is whatever Unicode calls a letter. A combining mark counts with its letter."
        })
        name:     text   "The visitor's full name."

        email:    email  "Where to write back."

        //review agent comment - Any text that holds no HTML tag.
        @regex("[^<]*(?:<(?![A-Za-z/!?])[^<]*)*")
        @max(2000)
        message:  text?  "What they asked for."

        received: date   "When the form arrived."
    }
}

// One shared connection to the e-mail provider. Use it with a dot: Email.send(...)
@provider("Resend")
service Email "Sends e-mail on behalf of the studio." {
    setting apiKey: secret
    setting sender: email = "hello@studionoa.example"

    function send(to: email, subject: text, body: text) {
        human:  "send one email",
        intent: "Send one e-mail to {to} with this subject and body, from {sender}.",
        agent:  "One request to the provider. If the provider refuses, the caller gets a clear error."
    }
}

// The two callbacks of the contact form. Inside a function, lines run in order.
function emailTheOwner(lead: Lead) {
    Email.send(
        to: "noa@studionoa.example",
        subject: "New lead from the site",
        body: {
            human:  "short summary of the lead",
            intent: "A short summary of the lead: name, e-mail and the message.",
            agent:  "Plain text, three lines."
        }
    )
}

function saveTheLead(lead: Lead) {
    Leads.add(lead, received: now)
}

// What the Admin page may ask for. Only the owner gets an answer.
@auth(Owner)
api {
    getLeads({
        human:  "everyone who wrote to us, the newest first",
        intent: "All rows of {Leads}, the newest {Leads.received} first, each with its {Leads.received}, {Leads.name}, {Leads.email} and {Leads.message}. Nothing comes back when {Leads} has no rows."
    })
}
`,
      'content.kav': `// Content lives apart from structure. Editing a value here rebuilds this one piece and nothing else.
var services: WebpartsCommon.Feature[] = [
    { icon: "🏠", title: "Private homes", text: "From the first sketch to the keys." },
    { icon: "🏢", title: "Offices",       text: "Workspaces people want to come back to." },
    { icon: "🌿", title: "Renovations",   text: "New life for old walls." }
]

var quotes: WebpartsCommon.Testimonial[] = [
    { quote: "They listened more than they talked.", author: "Dana L.", role: "Homeowner" },
    { quote: "On time, on budget, and beautiful.",   author: "Yossi M." }
]

var projects: WebpartsCommon.Card[] = [
    { title: "House on the Carmel", text: "Four levels on a steep slope.", image: "img/carmel.jpg" },
    { title: "Port Loft",           text: "An old warehouse, reborn.",     image: "img/port-loft.jpg" },
    { title: "Garden Office",       text: "A studio between the trees.",   image: "img/garden-office.jpg" },
    { title: "Stone Courtyard",     text: "A house around an olive tree.", image: "img/courtyard.jpg" }
]

var numbers: WebpartsCommon.Stat[] = [
    { value: "48", label: "projects" },
    { value: "12", label: "years" },
    { value: "4",  label: "architects" }
]

var team: WebpartsCommon.Person[] = [
    { name: "Noa Shalev",   role: "Founder" },
    { name: "Amir Katz",    role: "Senior architect" },
    { name: "Lior Ben-Ami", role: "Architect" },
    { name: "Maya Peretz",  role: "Interior design" }
]
`
    },
    notes: {
      'function:saveTheLead/line:1': { by: 'agent', date: '2026-12-08', text: 'This adds one row to the table Leads. The fields of lead (name, email, message) fill the columns of the same names. The column received is not part of the form, so it is given here: now means the moment the form arrived.' },
      'page:Contact/composition': { by: 'agent', date: '2026-12-08', text: 'The form shows one input for each field of Lead and nothing more. When it is sent, both callbacks get the same filled form and start together. If the e-mail fails, the lead is still saved, and the other way round.' }
    },
    review: {
      verdict: 'ready', by: 'agent', date: '2026-12-08', summary: 'This can be planned. One question about the client logos.',
      units: { site: { effort: 2 }, 'page:Home': { effort: 2 }, 'webpart:ClientLogos': { effort: 2 }, 'page:Projects': { effort: 1 }, 'page:About': { effort: 1 }, 'page:Contact': { effort: 2 }, 'page:Admin': { effort: 3 }, 'service:Email': { effort: 3 }, 'function:emailTheOwner': { effort: 1 }, 'function:saveTheLead': { effort: 1 }, 'api:getLeads': { effort: 2 } },
      findings: [
        { id: 'f1', at: 'webpart:ClientLogos/webpart:1', kind: 'missing', level: 'question', message: 'The strip shows client logos, and the project names no client and no logo. As written, the builder draws grey placeholder marks.', question: 'Which clients are shown, and where do their logos come from?' }
      ]
    }
  },

  draft: {
    title: 'Corner Bakery (first draft)',
    blurb: 'Straight after the request: stage 2 has not passed yet.',
    active: 'site.kav',
    files: {
      'site.kav': `// A first draft, written right after the request:
// "a site for my bakery, today's breads, and people can order for tomorrow".
// Stage 2 has not passed: some descriptions are still one line, and one cannot be built.
@html @node @css
website CornerBakery {

    theme {
        primary:    #B5532A
        background: #FFF8EE
        text:       #3B2A20
        font:       "Nunito"
        mood:       "warm, smells like bread"
    }

    layout {
        WebpartsCommon.Navbar(brand: "Corner Bakery", links: [Home, Order])
        body
        WebpartsCommon.Footer(text: "Open every day from 6:00")
    }

    page Home at "/" {
        WebpartsCommon.Hero(title: "Bread, every morning", subtitle: "Baked two streets from here.")
        webpart("today's bread list with prices, the sold out ones look crossed out")
        webpart({
            human:   "make it pop",
            unclear: "This does not say what should appear on the page or what it should do. What is it, and what should a visitor see?"
        })
    }

    page Order at "/order" {
        WebpartsCommon.Form(collects: BreadOrder, callbacks: [saveTheOrder], thanks: "See you tomorrow morning.")
    }
}

data BreadOrder {
    name:   text
    phone:  text
    bread:  text
    pickup: date
}

@sqlite
database BakeryData {
    table Orders "Every order that came in from the site." {
        name:   text  "Who ordered."
        phone:  text  "How to reach them."
        bread:  text  "What they want."
        pickup: date  "When they come to take it."
    }
}

function saveTheOrder(order: BreadOrder) {
    Orders.add(order)
    "tell the baker somehow"
}
`
    },
    notes: {},
    review: {
      verdict: 'blocked', by: 'agent', date: '2026-12-08', summary: 'I cannot make a plan from this yet. One description is not something that can be built, and three places need an answer from you.',
      units: { site: { effort: 2 }, 'page:Home': { effort: 3 }, 'page:Order': { effort: 2 }, 'function:saveTheOrder': { effort: 2 } },
      findings: [
        { id: 'f1', at: 'page:Home/webpart:2', kind: 'unclear', level: 'blocker', message: '"make it pop" does not describe anything to build. I marked it in the source.', question: 'What should a visitor see in this spot? If nothing, delete the line.' },
        { id: 'f2', at: 'page:Home/webpart:1', kind: 'mismatch', level: 'question', message: 'The bread list shows names and prices, but nothing in the project holds breads or prices. If I build it now I would have to invent them, and the build would not match what you meant.', question: 'Should I add a table Breads (name, price, soldOut) and an admin page to edit it? Or is the list fixed content?' },
        { id: 'f3', at: 'function:saveTheOrder/line:2', kind: 'vague', level: 'question', message: '"tell the baker somehow" can be an e-mail, a text message, or a screen in the bakery. There is no service in the project for any of them.', question: 'How does the baker want to hear about a new order?' },
        { id: 'f4', at: 'page:Order/composition', kind: 'missing', level: 'question', message: 'The form lets a customer choose any pickup date, including today and days the bakery is closed.', question: 'Which dates may be chosen? For example: from tomorrow on, any day.' }
      ]
    }
  },

  lamp: {
    title: 'Lamp Room (with libraries)',
    blurb: 'A site that takes its lamp from a library in a folder of its own. That library imports a second one.',
    active: 'site.kav',
    files: {
      'site.kav': `// Lamp Room: a small site that takes its lamp from a library.
// A library is Kavana source in a folder of its own. An import line names the folder,
// and the name after "import" is the name that the library declares.
import Lights from "libraries/Lights" version "1.0.0"
import Design from "libraries/Design"

@vue @python @tailwind
website LampRoom {

    theme {
        primary:    #FFB703
        background: #10131A
        text:       #F4F4F4
        font:       "Inter"
        radius:     12
        mood: {
            human:  "calm, a dark room with one warm light",
            intent: "Calm and quiet: a dark room lit by one warm light.",
            agent:  "Large dark areas, and one warm color for everything that glows."
        }
    }

    layout {
        WebpartsCommon.Navbar(brand: "Lamp Room", links: [Room, Help])
        body
        WebpartsCommon.Footer(text: "A small room with one lamp.")
    }

    // What comes from a library is written with the name of the library in front.
    page Room at "/" {
        WebpartsCommon.Heading(text: "One lamp", level: 1)
        var lamp = Lights.Lamp()
        Lights.Caption(label: "The lamp on the table")
        Remote(controls: lamp)
    }

    page Help at "/help" {
        Design.Badge(label: "Help")
        WebpartsCommon.TextBlock(text: "Press On or Off, or move the slider.")
        WebpartsCommon.Button(label: "Back", target: Room)
    }
}

// A webpart of the project itself. It knows the lamp only through the interface that the library declares.
webpart Remote(controls: Lights.I_Switch) {
    var remote = new webpart({
        human:  "two buttons, On and Off, and a slider",
        intent: "Two buttons, On and Off, and a slider under them.",
        agent:  "The buttons stand side by side. The slider is as wide as both together."
    })

    when {
        human:  "the On button is pressed",
        intent: "The On button is pressed.",
        agent:  "A press counts when the button is let go."
    } => controls.turnOn()
    when {
        human:  "the Off button is pressed",
        intent: "The Off button is pressed.",
        agent:  "A press counts when the button is let go."
    } => controls.turnOff()
    when {
        human:  "the slider moves; level is its value",
        intent: "The slider moves. level is where the slider stands, from 0 to 100.",
        agent:  "Sent while the slider is dragged, and not only when it is let go."
    } => controls.dim(level)

    return remote
}
`,
      'libraries/Lights/lights.kav': `// The library Lights. A library is ordinary Kavana source: the line below gives it a name,
// and a project that imports it writes that name in front of what it takes, as in Lights.Lamp()
library Lights "Lamps, and what switches them." version "1.0.0"

// A library may import another library. The folder is counted from the folder of this library.
import Design from "../Design"

// The contract between whoever switches a lamp and the lamp.
interface I_Switch "Turns something on and off." {
    turnOn()
    turnOff()
    dim(level: number)  "level is from 0 to 100."
}

// Inside the library its own things are written without its name: I_Switch, and not Lights.I_Switch.
webpart Lamp() implements I_Switch {
    var lamp = new webpart({
        human:  "a round lamp that glows",
        intent: "A round lamp. When it is on, it glows.",
        agent:  "It starts dark. The glow is a soft ring of light around the lamp."
    })

    on turnOn() => {
        human:  "the lamp lights up",
        intent: "The lamp lights up at full strength.",
        agent:  "It takes about a quarter of a second."
    }
    on turnOff() => {
        human:  "the lamp goes dark",
        intent: "The lamp goes dark.",
        agent:  "It fades out in about a quarter of a second."
    }
    on dim(level) => {
        human:  "the lamp glows at that level",
        intent: "The lamp glows at the strength that level gives: 0 is dark, and 100 is full strength.",
        agent:  "The change is smooth, with no steps."
    }

    return lamp
}

// One line inside, so the webpart hands that line back. The line is a webpart of another library.
webpart Caption(label: text) {
    Design.Badge(label: label)
}

// The project that imports this library does not use Spare.
// So nothing of it is reviewed there, and no code is built for it.
webpart Spare() {
    webpart("a spare bulb in its box")
}
`,
      'libraries/Design/design.kav': `// The library Design. It declares no version, so whoever imports it takes what the folder holds.
library Design "The small things that every team uses."

webpart Badge(label: text) {
    webpart({
        human:  "a small rounded label",
        intent: "A small label with rounded ends that shows the text it was given.",
        agent:  "One line of text, in the main color of the site. It never wraps."
    })
}
`
    },
    notes: {
      'page:Room/composition': { by: 'agent', date: '2026-12-10', text: 'The lamp comes from the library Lights, and the remote is a webpart of this project. The page gives the lamp a name (var lamp) so that the last line can hand it to the remote. The remote asks only for something that implements Lights.I_Switch, so it would work with any other lamp too.' },
      'webpart:Lights.Caption/composition': { by: 'agent', date: '2026-12-10', text: 'Caption is one line: a Badge of the library Design, with the label that Caption was given. The page uses Caption, so the project gets code for Badge too, although that page never names Design.' }
    },
    review: {
      verdict: 'ready', by: 'agent', date: '2026-12-10', summary: 'Everything here can be planned: the site, and what it uses of the two libraries. The webpart Spare of the library Lights is not used, so it was not reviewed.',
      units: { site: { effort: 2 }, 'page:Room': { effort: 1 }, 'page:Help': { effort: 1 }, 'webpart:Remote': { effort: 3 }, 'interface:Lights.I_Switch': { effort: 1 }, 'webpart:Lights.Lamp': { effort: 3 }, 'webpart:Lights.Caption': { effort: 1 }, 'webpart:Design.Badge': { effort: 1 } },
      findings: []
    }
  },
  blank: {
    title: 'Empty project',
    blurb: 'One page. Start typing.',
    active: 'site.kav',
    files: {
      'site.kav': `// Type @ on the line above "website" to pick the technology.
// Inside a page, press Ctrl+Space to see the webparts you can place.
website MySite {

    page Home at "/" {
        WebpartsCommon.Hero(title: "Hello")
    }
}
`
    },
    notes: {}, review: null
  }
};

// The edition of the shipped samples: 8 lowercase hex digits, the 32-bit FNV-1a hash of the UTF-8 bytes of their JSON text.
// The IDE puts it in the name of its saved state (LS_KEY in ui1.js), so every change of a shipped sample gives a new name
// by itself, and no browser keeps showing a saved copy of an older sample. A plain, fixed hash, no crypto and nothing
// async: the same samples give the same digits in every browser and in node.
function samplesEdition(samples) {
  let h = 0x811c9dc5;
  const take = function (b) { h = Math.imul(h ^ b, 0x01000193); };
  for (const ch of JSON.stringify(samples)) {
    const c = ch.codePointAt(0);
    if (c < 0x80) take(c);
    else if (c < 0x800) { take(0xc0 | (c >> 6)); take(0x80 | (c & 63)); }
    else if (c < 0x10000) { take(0xe0 | (c >> 12)); take(0x80 | ((c >> 6) & 63)); take(0x80 | (c & 63)); }
    else { take(0xf0 | (c >> 18)); take(0x80 | ((c >> 12) & 63)); take(0x80 | ((c >> 6) & 63)); take(0x80 | (c & 63)); }
  }
  return ('00000000' + (h >>> 0).toString(16)).slice(-8);
}
