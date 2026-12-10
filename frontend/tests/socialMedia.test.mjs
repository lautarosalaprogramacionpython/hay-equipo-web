import assert from "node:assert/strict";
import { test } from "node:test";
import { describeSocialMedia } from "../src/socialMedia.js";

test("social image uploads retain the 8 MB limit", () => {
  assert.equal(describeSocialMedia({ type: "image/jpeg", size: 8 * 1024 * 1024 }, "post").kind, "image");
  assert.throws(
    () => describeSocialMedia({ type: "image/png", size: 8 * 1024 * 1024 + 1 }, "story"),
    /8 MB/,
  );
});

test("posts and stories accept supported videos up to 25 MB", () => {
  const video = describeSocialMedia({ type: "video/mp4", size: 25 * 1024 * 1024 }, "story");
  assert.deepEqual([video.kind, video.extension, video.contentType], ["video", "mp4", "video/mp4"]);
  assert.throws(
    () => describeSocialMedia({ type: "video/webm", size: 25 * 1024 * 1024 + 1 }, "post"),
    /25 MB/,
  );
});

test("chat accepts supported audio up to 10 MB but social posts do not", () => {
  assert.equal(
    describeSocialMedia({ type: "audio/webm;codecs=opus", size: 10 * 1024 * 1024 }, "chat").contentType,
    "audio/webm",
  );
  assert.throws(
    () => describeSocialMedia({ type: "audio/mpeg", size: 2048 }, "post"),
    /imagen JPG/,
  );
  assert.throws(
    () => describeSocialMedia({ type: "audio/ogg", size: 10 * 1024 * 1024 + 1 }, "chat"),
    /10 MB/,
  );
});

test("unsupported and empty files fail before upload", () => {
  assert.throws(
    () => describeSocialMedia({ type: "application/pdf", size: 300 }, "chat"),
    /imagen, video o audio/,
  );
  assert.throws(
    () => describeSocialMedia({ type: "image/jpeg", size: 0 }, "chat"),
    /más de 0/,
  );
});
