#include "../original.h"

// 004de7b0
/* Test whether a Spy now passes as a member of the given tribe. */

undefined4 spy_shows_tribe(T_person *person,uint param_2)

{
  if (person->model == 5) {
    if ((person->disguise & 0x3f) == 0) {
      if (person->disguise >> 6 == param_2) {
        return 1;
      }
    }
    else if ((int)person->tribe == param_2) {
      return 1;
    }
  }
  return 0;
}
