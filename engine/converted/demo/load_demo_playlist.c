#include "demo.h"

// 004b30e0
/* Read rdmnNNN.dat and start its first demo. The original can also end a demo after a number of turns.
   The list has no such number */
int load_demo_playlist(int list)
{
  char path[272], folder[272], kind[256], *text = (char *)big_temp_buffer;
  int length = 0, number, turns;

  demo_list_count = 0;
  demo_list_place = -1;
  get_global_file_path(folder, "RDDATA", 0);
  _sprintf(path, "%s\\RDMN%03d.dat", folder, list);
  file_name_validation(global_string_buffer, path);
  if (read_file_to_mem(global_string_buffer, text, 0xfffffff, &length) || !length) return 0;
  for (int i = 0; i < length; i++) if (text[i] == '\n') text[i] = 0;
  for (char *line = text; line < text + length; line++) {
    // MONTYPE_GAME, MONTYPE_RESTART or MONTYPE_STOP. The rest are notes
    if (*line == 'M' && _sscanf(line + 8, "%s %ld %ld", kind, &number, &turns) == 3) {
      demo_list[demo_list_count].kind = *kind == 'G' ? 3 : *kind == 'R' ? 2 : 1;
      demo_list[demo_list_count].number = number;
      demo_list[demo_list_count++].length = turns;
    }
    while (*line) line++;
  }
  return play_next_demo();
}
