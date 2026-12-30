// Keys in the menus.
#include "frontend/frontend.h"

/** Numbers of keys. The second ones are those beside the digits. */
enum class Key : i32 {
  escape = 0x1,
  tab = 0xf,
  enter = 0x1c,
  up = 0x48,
  left = 0x4b,
  right = 0x4d,
  down = 0x50,
  second_enter = 0x9c,
  second_up = 0xc8,
  second_left = 0xcb,
  second_right = 0xcd,
  second_down = 0xd0,
};
constexpr u32 only_digits = 0x2;  // bit of `typed_text_flags`

/** For a grey row the original reads a variable that it has never set. Such rows are only in its own options. */
static bool can_be_chosen(const MenuRow &row) {
  if (row.item->has(ItemFlag::unavailable)) return false;
  switch (row.kind) {
    case RowKind::opens_menu:
    case RowKind::value_button:
    case RowKind::text_field:
    case RowKind::number:
    case RowKind::slider: return true;
    case RowKind::button:  // ours: the original has no grey buttons, see `greyOut` in app/flow.ts
    case RowKind::choice:
    case RowKind::on_off: return !row.item->has(ItemFlag::grey);
    default: return false;
  }
}

/** The next row that can be chosen, `step` 1 down or -1 up. It goes on at the other end. */
static void choose_row(Menu &open, i32 step) {
  const i32 before = open.chosen;
  do {
    open.chosen += step;
    if (open.chosen >= open.row_count) open.chosen = 0;
    if (open.chosen < 0) open.chosen = open.row_count - 1;
  } while (!can_be_chosen(open.rows[open.chosen]) && open.chosen != before);
}

static void go_up(MenuList &list) {
  if (list.chosen > 0) {
    if (--list.chosen < list.first) list.first--;
  } else {
    list.chosen = list.count - 1;
    list.first = larger(list.count - list.shown, 0);
  }
}

static void go_down(MenuList &list) {
  if (list.chosen < list.count - 1) {
    const i32 end = list.first + list.shown;
    if (++list.chosen >= end && end < list.count) list.first++;
  } else {
    list.chosen = list.first = 0;
  }
}

/** The entry above or below. It goes on at the other end. */
static void choose_entry(MenuList &list, i32 step) {
  if (step < 0) go_up(list);
  else go_down(list);
  using Pick = i32(MenuList *, i32);
  if (list.pick) reinterpret_cast<Pick *>(list.pick)(&list, 0);
}

static void move_choice(Menu &open, i32 step) {
  if (open.list == -1) return choose_row(open, step);
  const MenuRow &row = open.rows[open.lists[open.list]];
  if (row.kind == RowKind::list) choose_entry(reinterpret_cast<MenuList &>(*row.item), step);
}

/** Tab goes to the next list, and after the last one back to the rows. */
static void choose_list(Menu &open) {
  if (open.list_count > 0 && ++open.list >= open.list_count) open.list = -1;
}

static void type_key(Key key) {
  if (key == Key::enter || key == Key::second_enter) return keep_typed_text();
  i32 letters = 0;
  while (typed_text[letters]) letters++;
  const u8 letter = letter_of_key(i32(key), menu_modifiers);
  if (letter < ' ' || letters >= typed_text_room) return;
  if (typed_text_flags & only_digits && (letter < '0' || letter > '9')) return;
  typed_text[letters] = letter;
  typed_text[letters + 1] = 0;
}

// 0045a500
/** Cursor keys, Tab, Enter and Esc, or letters of a text that is typed. */
HOOKABLE void menu_key(i32 number, i32 down) {
  const Key key = Key(number);
  Menu &open = menu_of(menu);
  if (typed_text) clear(MenuFlag::mouse_mode);
  if (!down || (slider_held && !typed_text)) return;
  if (menu == MenuId::startup) return run_timed_menu_action();
  if (typed_text && key != Key::escape) return type_key(key);
  switch (key) {
    case Key::escape: return menu_back();
    case Key::enter:
    case Key::second_enter:
      if (enter_used == 1) {
        enter_used = 0;
        return;
      }
      menu_key_pressed = MenuKey::enter;
      break;
    case Key::left:
    case Key::second_left: menu_key_pressed = MenuKey::previous; break;
    case Key::right:
    case Key::second_right: menu_key_pressed = MenuKey::next; break;
    case Key::tab: choose_list(open); break;
    case Key::up:
    case Key::second_up: move_choice(open, -1); break;
    case Key::down:
    case Key::second_down: move_choice(open, 1); break;
    default: return;
  }
  clear(MenuFlag::mouse_mode);
}
