import express from "express";
import bodyParser from "body-parser";
import pg from "pg";
import axios from "axios";

const app = express();
const port = 3000;

// Fake data source to mimic database rows
const db = new pg.Client({
  user: "postgres",
  host: "localhost",
  database: "MyBooks Reviews",
  password: "m71212",
  port: 5432,
});
db.connect();
const seedBooks = [
  {
    title: "It Ends With Us",
    author: "Hoover, Colleen",
    isbn: "9781432899790",
    rating: 4.8
  },
  {
    title: "The Silent Patient",
    author: "Michaelides, Alex",
    isbn: "9781250301697",
    rating: 4.6
  },
  {
    title: "Atomic Habits",
    author: "Clear, James",
    isbn: "9780735211292",
    rating: 4.9
  }
];

let books = [...seedBooks];

function sortBooks(list, sortBy) {
  const normalized = Array.isArray(list) ? [...list] : [];
  if (sortBy === "title") {
    return normalized.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
  }
  return normalized.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
}

async function fetchBooksFromDB(sortBy) {
  const orderBy = sortBy === "title" ? "title ASC" : "rating DESC";
  const result = await db.query(`SELECT * FROM reviewedbooks ORDER BY ${orderBy}`);
  return result.rows;
}

app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static("Public"));
app.set("view engine", "ejs");

app.get("/cover", async (req, res) => {
  res.render("Cover.ejs");

});
app.get("/", async (req, res) => {
  const sortBy = req.query.sort === "title" ? "title" : "rating";
  try {
    const dbBooks = await fetchBooksFromDB(sortBy);
    books = dbBooks.length ? dbBooks : books;
    res.render("index.ejs", { books: sortBooks(books, sortBy), sortBy });
  } catch (error) {
    console.error("Error fetching books:", error);
    res.render("index.ejs", {
      books: sortBooks(books, sortBy),
      sortBy,
      error: "Unable to load books right now."
    });
  }
});

app.post("/add", async (req, res) => {
  const newBook = {
    title: req.body.title,
    note : req.body.note,
    rating: req.body.rating,
    author: req.body.author,
    isbn: req.body.isbn
  };
  await db.query(
    "INSERT INTO reviewedbooks (title, note, rating, author, isbn) VALUES ($1, $2, $3, $4, $5)",
    [newBook.title, newBook.note, newBook.rating, newBook.author, newBook.isbn]
  );

  res.redirect("/");
});
app.get("/new-Review", (req, res) => {
  res.render("newNote.ejs");
});
app.get("/viewNote/:id", async(req, res) => {
  const bookId = req.params.id;
  const result = await db.query("SELECT * FROM reviewedbooks WHERE id = $1", [bookId]);
  const book = result.rows[0];
  res.render("viewNote.ejs", { book });
});
app.get("/updateNote/:id", async(req, res) => {
  const bookId = req.params.id;
  const result = await db.query("SELECT * FROM reviewedbooks WHERE id = $1", [bookId]);
  const book = result.rows[0];
  res.render("updateNote.ejs", { book });
});

app.patch("/updateBook/:id", async (req, res) => {
  const bookId = Number(req.params.id);
  if (Number.isNaN(bookId)) {
    return res.status(400).json({ error: "Invalid book id" });
  }

  const { title, note, author, isbn, rating } = req.body;

  try {
    const result = await db.query(
      `UPDATE reviewedbooks
       SET title = COALESCE($1, title),
           note = COALESCE($2, note),
           author = COALESCE($3, author),
           isbn = COALESCE($4, isbn),
           rating = COALESCE($5, rating)
       WHERE id = $6
       RETURNING *`,
      [title, note, author, isbn, rating, bookId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Book not found" });
    }

    return res.json(result.rows[0]);
  } catch (err) {
    console.error("Error updating book:", err);
    return res.status(500).json({ error: "Failed to update book" });
  }
});
app.get("/deletex/:id", async (req, res) => {
  console.log("Deleting book with ID:", req.params.id);
  const bookId = Number(req.params.id);
  if (Number.isNaN(bookId)) {
    return res.status(400).json({ error: "Invalid book id" });
  }

  try {
    const result = await db.query("DELETE FROM reviewedbooks WHERE id = $1", [bookId]);
    res.redirect("/");
  
  } catch (err) {
    console.error("Error deleting book:", err);
    return res.status(500).json({ error: "Failed to delete book" });
  }});
app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
