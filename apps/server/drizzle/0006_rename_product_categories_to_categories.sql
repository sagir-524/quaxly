-- Rename product_categories → categories. In place, so existing rows and links are kept.
ALTER TABLE "product_categories" RENAME TO "categories";--> statement-breakpoint
ALTER TABLE "categories" RENAME CONSTRAINT "product_categories_pkey" TO "categories_pkey";--> statement-breakpoint
ALTER TABLE "categories" RENAME CONSTRAINT "product_categories_parent_id_product_categories_id_fk" TO "categories_parent_id_categories_id_fk";--> statement-breakpoint
ALTER TABLE "product_category_links" RENAME CONSTRAINT "product_category_links_category_id_product_categories_id_fk" TO "product_category_links_category_id_categories_id_fk";--> statement-breakpoint
ALTER INDEX "product_categories_parent_name_unique" RENAME TO "categories_parent_name_unique";--> statement-breakpoint
ALTER INDEX "product_categories_parent_id_idx" RENAME TO "categories_parent_id_idx";
