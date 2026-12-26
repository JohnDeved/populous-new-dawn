#include "menus.h"

enum { LAST = 0x80000000 };  // ends rows, choices and the menus themselves

// 00459f40
/* Count the rows of all menus and the choices of their rows, and find the first row for the keys.
   Left out: tables with columns, for lists of saved games and players */
void set_up_menus(void)
{
  for (T_menu *shown = menus; shown < &menus[22]; shown++) {
    shown->row_count = 0;
    shown->chosen = shown->list = -1;
    shown->list_count = 0;
    for (T_menu_row *row = shown->rows; row->kind != LAST; row++) {
      T_menu_item *item = row->item;
      if (row->kind == CHOICE) {
        item->value = 0;
        while (((int *)item->texts)[item->value] != LAST) item->value++;
      }
      if (shown->chosen == -1 && can_be_chosen(row)) shown->chosen = shown->row_count;
      if (row->kind == LIST || row->kind == COLUMNS) shown->list_count++;
      shown->row_count++;
    }
    int list = 0;
    shown->lists = malloc_1(4 * shown->list_count);
    for (int row = 0; row < shown->row_count; row++) {
      int kind = shown->rows[row].kind;
      if (kind == LIST || kind == COLUMNS) shown->lists[list++] = row;
    }
  }
  slider_held = 0;
  menu_key_pressed = 0;
}
