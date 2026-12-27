// Files of the game.
#pragma once
#include "records/basics.h"

extern "C" {
  void file_name_validation(char *path, const char *name);
  void no_file_message();
  void reset_global_palettes_4a3200();
  u32 read_file_to_mem(const char *path, void *memory, i32 most, i32 *length);
}
