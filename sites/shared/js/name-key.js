// Indonesian name matching for Kabar Posko.
//
// The same person is written many ways on posko lists: old spelling (Djoko, Soeharti),
// new spelling (Joko, Suharti), regional habits (Fatimah, Patima) and the many forms of
// Muhammad. NameKey turns each word of a name into one canonical key, so these forms
// meet. Two different people can share a key: a match is a lead to check at the desk,
// never an identification.

/**
 * Canonical keys, spelling variants, masked display names and age bands.
 */
export class NameKey {
  /**
   * Words that are titles or kinship terms, not part of the name.
   */
  static TITLES = new Set([
    "bapak", "bpk", "pak", "ibu", "bu", "haji", "hajjah", "hj", "h", "sdr", "sdri",
    "nyonya", "tuan", "tn", "dr", "ir", "drs", "mbak", "mas", "bang", "kak", "dik",
    "adik", "bin", "binti", "alm", "almarhum", "almarhumah",
  ]);

  /**
   * Canonical forms of Muhammad and its short forms, all mapped to one key.
   */
  static MUHAMMAD = new Set(["muhamad", "mohamad", "muhamed", "mohamed", "moh", "muh", "mhd", "md", "m"]);

  /**
   * Letter groups rewritten in this order to reach the canonical key. Old spelling first,
   * then sounds that regional spellings swap, then y and j, which the old and new
   * spellings use for each other.
   */
  static REWRITES = [
    ["oo", "u"], ["oe", "u"], ["ie", "i"], ["dj", "j"], ["tj", "c"], ["sj", "sy"],
    ["nj", "ny"], ["ch", "h"], ["kh", "h"], ["dh", "d"], ["th", "t"], ["ph", "p"],
    ["f", "p"], ["v", "p"], ["q", "k"], ["z", "s"], ["x", "ks"], ["y", "j"],
  ];

  /**
   * Split a name into lower-case words without accents, digits or punctuation.
   *
   * :param name: A name as someone typed it.
   * :return: The words, titles left in.
   */
  static words(name) {
    return String(name ?? "")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z]+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean);
  }

  /**
   * The words of a name without titles such as Pak, Ibu or Hj.
   *
   * :param name: A name as someone typed it.
   * :return: The name's own words, lower case.
   */
  static nameWords(name) {
    return NameKey.words(name).filter(word => !NameKey.TITLES.has(word));
  }

  /**
   * The canonical key of one word.
   *
   * :param word: One lower-case word.
   * :return: The key, the same for the word's common spellings.
   */
  static canonical(word) {
    let key = word;
    for (const [from, to] of NameKey.REWRITES) {
      key = key.replaceAll(from, to);
    }
    key = key.replace(/(.)\1+/g, "$1");
    if (key.length > 3 && key.endsWith("h")) {
      key = key.slice(0, -1);
    }
    return NameKey.MUHAMMAD.has(key) ? "muhamad" : key;
  }

  /**
   * The canonical keys of a name's words, in order, without repeats.
   *
   * :param name: A name as someone typed it.
   * :return: The keys.
   */
  static keys(name) {
    return [...new Set(NameKey.nameWords(name).map(NameKey.canonical))];
  }

  /**
   * Spellings of a name that a family might also find on a list, such as Djoko for
   * Joko. For people to read; matching uses keys().
   *
   * :param name: A name as someone typed it.
   * :param limit: The most variants to return.
   * :return: Capitalised variants, the name itself first.
   */
  static variants(name, limit = 8) {
    const words = NameKey.nameWords(name);
    if (!words.length) {
      return [];
    }
    let combos = [[]];
    for (const word of words) {
      const forms = NameKey.wordForms(word);
      combos = combos.flatMap(combo => forms.map(form => [...combo, form]));
      combos = combos.slice(0, limit * 4);
    }
    const seen = new Set();
    const out = [];
    for (const combo of combos) {
      const text = combo.map(NameKey.capitalise).join(" ");
      if (!seen.has(text)) {
        seen.add(text);
        out.push(text);
      }
      if (out.length === limit) {
        break;
      }
    }
    return out;
  }

  /**
   * The old and new spellings of one word.
   *
   * :param word: One lower-case word.
   * :return: The word, its new spelling and its old spelling, without repeats.
   */
  static wordForms(word) {
    if (NameKey.canonical(word) === "muhamad") {
      return [...new Set([word, "muhammad", "muhamad", "mohammad", "m"])];
    }
    const modern = word
      .replaceAll("oe", "u").replaceAll("dj", "j").replaceAll("tj", "c")
      .replaceAll("sj", "sy").replaceAll("nj", "ny").replaceAll("ch", "kh");
    const old = modern
      .replaceAll("u", "oe").replaceAll("c", "tj").replaceAll("sy", "sj")
      .replaceAll("ny", "nj").replace(/j(?!e)/g, "dj").replaceAll("y", "j");
    return [...new Set([word, modern, old])];
  }

  /**
   * Capitalise one word; a single letter becomes an initial such as "M.".
   *
   * :param word: One lower-case word.
   * :return: The word for display.
   */
  static capitalise(word) {
    if (word.length === 1) {
      return `${word.toUpperCase()}.`;
    }
    return word[0].toUpperCase() + word.slice(1);
  }

  /**
   * The name a public board shows: the first name and the last name's initial, or the
   * first name only for a child. A name of one word is the whole name, as many Indonesian
   * names are, so only its first letters are shown.
   *
   * :param name: The full name from the posko's own list.
   * :param age: The age in years, or null when unknown.
   * :return: The masked name, such as "Siti R.", "Sum…", "Budi (child)" or, with no age,
   *   "Darto (age not recorded)".
   */
  static display(name, age) {
    const words = NameKey.nameWords(name);
    if (!words.length) {
      return "Name not recorded";
    }
    const first = words.length === 1 ? NameKey.shorten(words[0]) : NameKey.capitalise(words[0]);
    if (!Number.isInteger(age)) {
      // Without an age the person may be a child, so show no more than for a child.
      return `${first} (age not recorded)`;
    }
    if (age < 18) {
      return `${first} (child)`;
    }
    if (words.length === 1) {
      return first;
    }
    return `${first} ${words[words.length - 1][0].toUpperCase()}.`;
  }

  /**
   * The first letters of a one-word name: at most three, and never more than half.
   *
   * :param word: A lower-case or capitalised name word.
   * :return: Such as "Sum…" or "A…".
   */
  static shorten(word) {
    const kept = word.slice(0, Math.min(3, Math.max(1, Math.floor(word.length / 2))));
    return `${kept[0].toUpperCase()}${kept.slice(1)}…`;
  }

  /**
   * The age band a public board shows instead of an exact age.
   *
   * :param age: The age in years, or null when unknown.
   * :return: A band such as "0-4", "5-12", "13-17", "18-29", "30-39", "60+" or "unknown".
   */
  static ageBand(age) {
    if (!Number.isInteger(age) || age < 0 || age > 120) {
      return "unknown";
    }
    if (age < 5) {
      return "0-4";
    }
    if (age < 13) {
      return "5-12";
    }
    if (age < 18) {
      return "13-17";
    }
    if (age < 30) {
      return "18-29";
    }
    if (age >= 60) {
      return "60+";
    }
    const decade = Math.floor(age / 10) * 10;
    return `${decade}-${decade + 9}`;
  }

  /**
   * Tell whether an age band can hold someone of about the given age, give or take
   * five years.
   *
   * :param band: A band from ageBand().
   * :param age: The approximate age the family gave.
   * :return: True when the band is unknown or overlaps the range.
   */
  static bandFits(band, age) {
    if (band === "unknown" || !Number.isInteger(age)) {
      return true;
    }
    const [low, high] = band === "60+" ? [60, 120] : band.split("-").map(Number);
    return age + 5 >= low && age - 5 <= high;
  }

  /**
   * True when an age band may be a child's. An unknown age counts, so the child rules
   * hold until the desk records an age.
   *
   * :param band: A band from ageBand().
   * :return: True for the bands under 18 and for "unknown".
   */
  static mayBeChild(band) {
    return band === "0-4" || band === "5-12" || band === "13-17" || band === "unknown";
  }
}
