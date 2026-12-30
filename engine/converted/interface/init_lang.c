#include "../original.h"

// 00492ff0
/* Load the texts of a language. The original asks the registry for the language first, and loads
   the fonts */

uint init_lang(int language)

{
  char name[16];
  uint found;

  if (text_memory != 0) {
    free_1(text_memory);
  }
  _sprintf(name,s_lang_02d_dat_005ca2c0,language);
  found = load_lang(name);
  if (found != 0) {
    reset_tooltip();
    if (loaded_language != -1) {
      layout_statistics();
    }
  }
  DAT_005cd934 = 1;
  loaded_language = language;
  return found;
}
