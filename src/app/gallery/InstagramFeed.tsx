"use client";
import { useEffect, useState } from "react";

const INSTAGRAM_TOKEN = process.env.NEXT_PUBLIC_IG_TOKEN; // we'll create this next

export default function InstagramFeed() {
  const [posts, setPosts] = useState<any[]>([]);

  useEffect(() => {
    async function load() {
      const res = await fetch(
        `https://graph.instagram.com/me/media?fields=id,media_url,permalink,media_type&access_token=${INSTAGRAM_TOKEN}`
      );
      const data = await res.json();
      setPosts(data.data || []);
    }
    load();
  }, []);

  return (
    <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {posts.map((post) => (
        <a
          key={post.id}
          href={post.permalink}
          target="_blank"
          rel="noopener noreferrer"
          className="block overflow-hidden rounded-xl shadow hover:opacity-90 transition"
        >
          {post.media_type === "VIDEO" ? (
            <video src={post.media_url} className="w-full h-full object-cover" autoPlay loop muted />
          ) : (
            <img src={post.media_url} className="w-full h-full object-cover" />
          )}
        </a>
      ))}
    </div>
  );
}
