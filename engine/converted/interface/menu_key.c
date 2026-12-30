#include "menus.h"

SMALL void choose_next(T_menu *shown, int step)
{
  int before = shown->chosen;
  do {
    shown->chosen += step;
    if (shown->chosen >= shown->row_count) shown->chosen = 0;
    if (shown->chosen < 0) shown->chosen = shown->row_count - 1;
  } while (!can_be_chosen(&shown->rows[shown->chosen]) && shown->chosen != before);
}

// The entry above or below the chosen one. The list goes on at its other end. If the chosen entry
// was out of view, the box moves only the way the key goes
SMALL void choose_entry(T_menu_list *list, int step)
{
  list->chosen += step;
  if (list->chosen < 0) {
    list->chosen = list->count - 1;
    list->first = list->count - list->shown;
    if (list->first < 0) list->first = 0;
  } else if (list->chosen >= list->count) {
    list->chosen = list->first = 0;
  } else if (step < 0) {
    if (list->chosen < list->first) list->first--;
  } else if (list->chosen >= list->first + list->shown && list->first + list->shown < list->count) {
    list->first++;
  }
  if (list->pick) ((code *)list->pick)(list, 0);
}

SMALL void type_key(int key)
{
  if (key == 0x1c || key == 0x9c) {
    keep_typed_text();
    return;
  }
  int letters = 0;
  while (typed_text[letters]) letters++;
  int letter = letter_of_key(key, menu_modifiers) & 0xff;
  if (letter < 0x20 || letters >= typed_text_room) return;
  if (typed_text_flags & 2 && (letter < '0' || letter > '9')) return;
  typed_text[letters] = letter;
  typed_text[letters + 1] = 0;
}

// 0045a500
/* Cursor keys, Tab to a list, Enter and Esc in menus, or letters of a text that is typed */
void menu_key(int key, int down)
{
  T_menu *shown = &menus[menu];
  if (typed_text) menu_flags &= ~MOUSE_MODE;
  if (!down || (slider_held && !typed_text)) return;
  if (menu == STARTUP_MENU) {
    run_timed_menu_action();
    return;
  }
  if (typed_text && key != 1) {
    type_key(key);
    return;
  }
  switch (key) {
  case 1: menu_back(); return;
  case 0xf:
    menu_flags &= ~MOUSE_MODE;
    if (shown->list_count > 0 && ++shown->list >= shown->list_count) shown->list = -1;
    return;
  case 0x1c: case 0x9c:
    if (enter_used == 1) {
      enter_used = 0;
      return;
    }
    menu_key_pressed = ENTER;
    break;
  case 0x4b: case 0xcb: menu_key_pressed = PREVIOUS; break;
  case 0x4d: case 0xcd: menu_key_pressed = NEXT; break;
  case 0x48: case 0xc8: case 0x50: case 0xd0:
    if (shown->list == -1) choose_next(shown, key == 0x48 || key == 0xc8 ? -1 : 1);
    else {
      T_menu_row *row = &shown->rows[shown->lists[shown->list]];
      if (row->kind == LIST) choose_entry((T_menu_list *)row->item, key == 0x48 || key == 0xc8 ? -1 : 1);
    }
    break;
  default: return;
  }
  menu_flags &= ~MOUSE_MODE;
}
