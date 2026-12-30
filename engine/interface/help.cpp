// The history of the encyclopaedia.
#include "files/files.h"
#include "interface/interface.h"
#include "records/interface.h"

// 0045d870
/** Room for 64 topics, and none in it. */
HOOKABLE void init_help_history() {
  help_history.room = 64;
  help_history.topics = static_cast<i32 *>(operator_new(help_history.room * sizeof(i32)));
  help_history.now = 0;
  help_history.count = 0;
}
