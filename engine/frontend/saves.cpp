// The menus with saved games, to load and to save.
#include "files/files.h"
#include "frontend/frontend.h"
#include "tribes/tribes.h"

/** Places 1 to 8 are the player's own. The quick save has the next one, and can only be loaded. */
constexpr i32 own_places = 8, quick_save = 9;
/**
 * Ours: the tabs of the browser share four quick saves, each with two automatic ones behind it, see
 * app/saves/saves.ts. The original only has the first quick save.
 */
constexpr i32 first_shared = 10, last_shared = 20, places_of_a_tab = 3;
/** Row of the list in both menus. In the menu to load the next row is the button Load. */
constexpr i32 list_row = 1, load_row = 2, ok_row = 2, cancel_row = 3;
/** Numbers of texts. */
constexpr i32 automatic_name = 264, no_name = 284, quick_save_name = 1183;
/** Letters that a name can have. */
constexpr i32 name_room = 31;

/** The campaign record, which is the file HDR of a saved game. */
constexpr i32 record_size = 0x1398, record_name = 0x38, record_levels = 0x60, record_flags = 0x1390,
              record_level = 0x1396;
constexpr i32 level_size = 0xa4, campaign_levels = 25;
constexpr u32 level_won = 0x1, single_mission = 0x100;  // bits of a level, and of the flags

static MenuList &list_of(MenuId number) { return reinterpret_cast<MenuList &>(item_of(number, list_row)); }
static i32 chosen_place(const MenuList &list) { return list.entries[list.chosen].value; }

static void path_of_record(char *path, i32 slot) {
  char folder[272];
  get_global_file_path(folder, "SAVE", 0);
  _sprintf(path, "%s\\%s%02d.%s", folder, "SAVGAM", slot, "HDR");
}

static bool read_record(u8 *record, i32 slot) {
  char path[272];
  i32 length = 0;
  path_of_record(path, slot);
  file_name_validation(global_string_buffer, path);
  read_file_to_mem(global_string_buffer, record, record_size, &length);
  return length == record_size;
}

/** The original takes a letter for a number with a sign, so one above 127, such as an e with an accent, gets 0xff in
 * front and another shape in the list. */
static void copy_name(wchar_t *to, const u8 *record) {
  i32 i = 0;
  do to[i] = i8(record[record_name + i]);
  while (record[record_name + i++]);
}

static bool is_quick(i32 slot) { return slot >= quick_save && (slot - quick_save) % places_of_a_tab == 0; }

/** Where a saved game goes on. On the star map after a mission that is the first one that is not won. */
static i32 mission_of(const u8 *record) {
  const u8 level = record[record_level];
  if (*reinterpret_cast<const u32 *>(record + record_flags) & single_mission) return level;
  if (level < campaign_levels) return level + 1;
  i32 mission = 1;
  while (mission < campaign_levels && record[record_levels + (mission - 1) * level_size] & level_won) mission++;
  return mission;
}

static void write_entry(MenuEntry &entry, const u8 *record) {
  if (is_quick(entry.value)) _wcscpy(entry.text, texts[quick_save_name]);
  else if (entry.value > quick_save) _swprintf(entry.text, L"%s %d", texts[automatic_name], mission_of(record));
  else if (!record[record_name]) _wcscpy(entry.text, texts[no_name]);
  else copy_name(entry.text, record);
}

/** Ours: the list can have more or fewer entries than the last time, and more than the box has room for. */
static void fit_list(MenuList &list) {
  const i32 hidden = larger(list.count - list.shown, 0);
  if (hidden) list.set(ItemFlag::scrolls);
  list.first = smaller(list.first, hidden);
  list.chosen = smaller(list.chosen, list.count - 1);
}

// 004c4040
/** The original knows nothing of the saves that are ours. If there are some, empty places are left out. */
HOOKABLE void list_saves(MenuList *list, i32 to_load) {
  u8 record[record_size];
  bool has_ours = false;
  for (i32 slot = first_shared; to_load && slot <= last_shared; slot++) has_ours |= read_record(record, slot);
  const i32 places = has_ours ? last_shared : to_load ? quick_save : own_places;
  if (list->entries) free_1(list->entries);
  list->entries = static_cast<MenuEntry *>(malloc_1(places * sizeof(MenuEntry)));
  list->count = 0;
  for (i32 slot = 1; slot <= places; slot++) {
    const bool is_there = read_record(record, slot);
    if (has_ours && !is_there) continue;
    MenuEntry &entry = list->entries[list->count++];
    entry.text[0] = 0;  // an empty place
    entry.pointed = 0;
    entry.value = slot;
    if (is_there) write_entry(entry, record);
  }
  fit_list(*list);
}

static void forget_entries(MenuList &list, i32 &is_new) {
  if (!is_new) return;
  list.count = 0;
  list.entries = nullptr;
  is_new = 0;
}

// 004c41f0
/** Without a saved game Load cannot be chosen. */
HOOKABLE void list_games_to_load(MenuList *list) {
  forget_entries(*list, load_list_is_new);
  list_saves(list, 1);
  bool has_games = false;
  for (i32 i = 0; i < list->count; i++) has_games |= list->entries[i].text[0] != 0;
  MenuItem &load = item_of(MenuId::load, load_row);
  if (has_games) load.clear(ItemFlag::unavailable);
  else load.set(ItemFlag::unavailable);
}

// 004c4480
HOOKABLE void list_games_to_save(MenuList *list) {
  forget_entries(*list, save_list_is_new);
  list_saves(list, 0);
}

// 004c4300
/** The original also shows the last picture again, until the game comes. */
HOOKABLE void load_picked_game() {
  const i32 found = load_game(chosen_place(list_of(MenuId::load)));
  if (!found) return;
  clear(LoadFlag::tutorial);
  clear_outcome();
  set_interface_state_2_3(i8(found == 2 ? Screen::star_map : Screen::mission));
  if (has(LevelFlag1::menu_open)) leave_pause_menu();
  else if (has(StarMapFlag::menu_open)) close_star_map_menu();
  else game_was_picked = 1;
}

// 004c4250
HOOKABLE void pick_game_to_load(MenuList *, i32 twice) {
  if (twice) load_picked_game();
}

// 004c43a0
/** The original takes the row for the place. Ours can leave places out, see `list_saves`. */
HOOKABLE void delete_picked_game() {
  char path[272];
  MenuList &list = list_of(MenuId::load);
  const i32 slot = chosen_place(list);
  path_of_record(path, slot);
  if (!get_file_attrs(path)) return;
  delete_file(path);
  delete_save_levels(slot);
  list_games_to_load(&list);
}

/** While a name is typed the list cannot be clicked, and the buttons OK and Cancel show. */
static void show_typing(bool types) {
  MenuItem &list = item_of(MenuId::save, list_row);
  if (types) list.set(ItemFlag::absent);
  else list.clear(ItemFlag::absent);
  for (i32 row = ok_row; row <= cancel_row; row++) {
    MenuItem &button = item_of(MenuId::save, row);
    if (types) button.clear(ItemFlag::unavailable);
    else button.set(ItemFlag::unavailable);
  }
}

// 004c4560
HOOKABLE void pick_place_to_save(MenuList *list) {
  clear(MenuFlag::clicked);
  type_text(list->entries[list->chosen].text, name_room, 0, reinterpret_cast<void *>(name_typed));
  list->typed = list->chosen;
  show_typing(true);
}

/** The menu that Save Game was chosen from. */
static MenuId menu_before() {
  if (has(LevelFlag1::menu_open)) return MenuId::pause;
  return has(StarMapFlag::menu_open) ? MenuId::star_map : MenuId::main;
}

// 004c44b0
/** With a name the game is saved. After that the original asks whether a text is still typed, which cannot be. */
HOOKABLE void name_typed(i32 given_up) {
  if (!given_up) {
    const MenuList &list = list_of(MenuId::save);
    const MenuEntry &entry = list.entries[list.typed];
    i32 i = 0;
    do campaign_record[record_name + i] = u8(entry.text[i]);
    while (campaign_record[record_name + i++]);
    if (save_game(entry.value)) open_menu(menu_before());
  }
  show_typing(false);
}

// 004c45c0
HOOKABLE void save_picked_game() { keep_typed_text(); }

// 004c45d0
HOOKABLE void cancel_name() { drop_typed_text(); }
