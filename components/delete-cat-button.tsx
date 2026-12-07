"use client";

import { deleteCatAction } from "@/lib/cats/actions";

type DeleteCatButtonProps = {
  catId: string;
  catName: string;
  className?: string;
  label?: string;
};

export function DeleteCatButton({ catId, catName, className, label = "Delete" }: DeleteCatButtonProps) {
  return (
    <form
      action={deleteCatAction}
      onSubmit={(event) => {
        if (!confirm(`Delete ${catName}? This permanently removes the cat profile, its photo and certificate, and all of its match requests. This cannot be undone.`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="cat_id" value={catId} />
      <button type="submit" className={className}>
        {label}
      </button>
    </form>
  );
}
