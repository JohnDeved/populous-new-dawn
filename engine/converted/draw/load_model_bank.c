#include "../original.h"

// 0040c670
/* Load a model bank; bank 0 means bank 2 */

void load_model_bank(char param_1)

{
  if (param_1 == '\0') {
    param_1 = '\x02';
  }
  load_model_bank_files(param_1);
  return;
}
