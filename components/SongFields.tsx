import { Field } from "./Input";
import { GENRES } from "@/libs/genres";

/** What can be said about a song, when uploading it and when editing it. */
const SongFields: React.FC<{
  values?: { title: string; author: string; genre: string | null };
  disabled?: boolean;
}> = ({ values, disabled }) => (
  <>
    <Field
      id="song-title"
      name="title"
      label="Title"
      required
      maxLength={120}
      defaultValue={values?.title}
      disabled={disabled}
    />
    <Field
      id="song-author"
      name="author"
      label="Artist"
      required
      maxLength={120}
      defaultValue={values?.author}
      disabled={disabled}
    />
    <div>
      <label htmlFor="song-genre" className="mb-1 block text-sm font-medium">
        Genre (optional)
      </label>
      <select
        id="song-genre"
        name="genre"
        defaultValue={values?.genre ?? ""}
        disabled={disabled}
        className="min-h-11 w-full rounded-lg border border-line bg-raised px-3"
      >
        <option value="">None of these</option>
        {GENRES.map((genre) => (
          <option key={genre}>{genre}</option>
        ))}
      </select>
    </div>
  </>
);

export default SongFields;
