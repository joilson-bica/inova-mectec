import {sqliteTable,text,integer} from "drizzle-orm/sqlite-core";
export const people=sqliteTable("people",{id:text("id").primaryKey(),email:text("email").notNull(),name:text("name").notNull(),phone:text("phone"),status:text("status").notNull(),expires:integer("expires").notNull(),changed:integer("changed").notNull()});
export const events=sqliteTable("events",{id:integer("id").primaryKey({autoIncrement:true}),uid:text("uid").notNull(),email:text("email").notNull(),label:text("label").notNull(),book:integer("book").notNull(),at:integer("at").notNull()});
export const challenges=sqliteTable("challenges",{
 id:text("id").primaryKey(),email:text("email").notNull(),name:text("name").notNull(),phone:text("phone").notNull(),created:integer("created").notNull(),issued:integer("issued").notNull(),attempts:integer("attempts").notNull(),state:text("state").notNull()
})
export const sessions=sqliteTable("sessions",{token:text("token").primaryKey(),uid:text("uid").notNull(),expires:integer("expires").notNull()})
export const mailer=sqliteTable("mailer",{id:integer("id").primaryKey(),digest:text("digest").notNull(),last:integer("last").notNull()})
