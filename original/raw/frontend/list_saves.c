#include "saves.h"

SMALL int read_record(byte *record, int slot)
{
  char path[272];
  int length = 0;
  path_of_record(path, slot);
  file_name_validation(global_string_buffer, path);
  read_file_to_mem(global_string_buffer, record, 0x1398, &length);
  return length == 0x1398;
}

/* Where the game goes on. On the star map after a mission that is the first one that is not won */
SMALL int mission_of(const byte *record)
{
  int level = record[0x1396];
  if (*(uint32_t *)(record + 0x1390) & 0x100) return level;  // a single mission counts from 1
  if (level < 25) return level + 1;
  for (level = 0; level < 24 && record[0x60 + level * 0xa4] & 1;) level++;
  return level + 1;
}

// 004c4040
/* Fill the list of saved games with their names. Without a name the place is empty. To load there
   is also the quick save. The original has no rows for automatic saves and those of other tabs. If
   there are some, empty places are left out, so that the box has room for them */
void list_saves(T_save_list *list, int to_load)
{
  byte record[0x1398];
  int places = to_load ? QUICK_SAVE : OWN_PLACES, automatic = 0;
  for (int slot = AUTOMATIC_SAVE; to_load && slot <= LAST_PLACE; slot++) automatic |= read_record(record, slot);
  if (automatic) places = LAST_PLACE;
  if (list->entries) free_1(list->entries);
  list->entries = malloc_1(places * sizeof(T_save_entry));
  list->count = 0;
  for (int slot = 1; slot <= places; slot++) {
    int found = read_record(record, slot);
    if (automatic && !found) continue;
    T_save_entry *entry = &list->entries[list->count++];
    for (int k = 0; k < 260; k++) entry->name[k] = 0;
    entry->pointed = 0;
    entry->slot = slot;
    if (!found) continue;
    // "Quicksave", "Auto Quick Save" with its mission, and what stands for no name
    if (slot >= QUICK_SAVE && (slot - QUICK_SAVE) % OF_ONE_TAB == 0) _wcscpy(entry->name, DAT_00973e24);
    else if (slot >= AUTOMATIC_SAVE) _swprintf(entry->name, L"%s %d", DAT_00972fc8, mission_of(record));
    else if (!record[0x38]) _wcscpy(entry->name, DAT_00973018);
    else for (int k = 0; record[0x38 + k]; k++) entry->name[k] = (int8_t)record[0x38 + k];
  }
  int hidden = list->count - list->shown;
  if (hidden > 0) list->flags |= SCROLLS;
  if (list->first > hidden) list->first = hidden > 0 ? hidden : 0;
  if (list->chosen >= list->count) list->chosen = list->count - 1;
}
