import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Users } from "lucide-react";
import PostCard from "@/components/PostCard";
import { usePostActions, usePosts } from "@/hooks/useApi";
import { useL } from "@/lib/l";
import { Load, Note, Title } from "@/app/kit";
import TypingBar from "@/app/TypingBar";

const Post = () => {
  const { L } = useL();
  const q = usePosts();
  const { like, save, comment } = usePostActions();
  const phrases = useMemo(() => [
    L("Shiriki picha ya shamba lako…", "Share a photo of your farm…"),
    L("Uliza swali kwa wakulima wenzako…", "Ask other farmers a question…"),
    L("Onyesha video ya kazi yako…", "Show a video of your work…"),
  ], [L]);
  return (
    <>
      <Title action={<Link to="/vikundi" className="flex min-h-12 items-center gap-2 rounded-full bg-brand px-5 text-[15px] font-bold text-white"><Users className="h-5 w-5" /> {L("Vikundi", "Groups")}</Link>}>{L("Jamii", "Community")}</Title>
      <TypingBar to="/post/unda" phrases={phrases} />
      <Load q={q}>
        {(posts) => posts.length === 0 ? <Note>{L("Bado hakuna machapisho. Kuwa wa kwanza.", "No posts yet. Be the first.")}</Note> : (
          <div className="flex flex-col gap-3 sm:gap-4">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} onLike={() => like.mutate(post.id)} onSave={() => save.mutate(post.id)} onComment={(text) => comment.mutate({ id: post.id, text })} />
            ))}
          </div>
        )}
      </Load>
    </>
  );
};

export default Post;
