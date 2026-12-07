import { BookChapter } from '../types/sonora';
import { makeCoverDataUrl } from './artwork';

export interface DemoBookSeed {
  id: string;
  title: string;
  author: string;
  coverDataUrl: string;
  chapters: BookChapter[];
}

export function getDemoBooks(): DemoBookSeed[] {
  return [
    {
      id: 'demo-book-meditations',
      title: 'Meditations',
      author: 'Marcus Aurelius',
      coverDataUrl: makeCoverDataUrl('Meditations', 'Marcus Aurelius', '#1a2232', '#8f7ec2'),
      chapters: [
        {
          title: 'Book II — On Morning Resolve',
          html: `<h2>Book II &mdash; On Morning Resolve</h2>
<p>Begin the morning by saying to thyself, I shall meet with the busybody, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil. But I who have seen the nature of the good that it is beautiful, and of the bad that it is ugly, and the nature of him who does wrong, that it is akin to me, not only of the same blood or seed, but that it participates in the same intelligence and the same portion of the divinity, I can neither be injured by any of them, for no one can fix on me what is ugly, nor can I be angry with my kinsman, nor hate him.</p>
<p>For we are made for co-operation, like feet, like hands, like eyelids, like the rows of the upper and lower teeth. To act against one another then is contrary to nature; and it is acting against one another to be vexed and to turn away.</p>
<p>Thou art an old man; no longer let this be a slave, no longer be pulled by the strings like a puppet to unsocial movements, no longer either be dissatisfied with thy present lot, or shrink from the future. All that is from the gods is full of Providence. That which is from fortune is not separated from nature or without an interweaving and involution with the things which are ordered by Providence.</p>
<p>Perform every act of thy life as though it were the very last, laying aside all carelessness and passionate aversion from the commands of reason, and all hypocrisy, and self-love, and discontent with the portion which has been given to thee.</p>`,
        },
        {
          title: 'Book IV — The Inner Citadel',
          html: `<h2>Book IV &mdash; The Inner Citadel</h2>
<p>Men seek retreats for themselves, houses in the country, sea-shores, and mountains; and thou too art wont to desire such things very much. But this is altogether a mark of the most common sort of men, for it is in thy power whenever thou shalt choose to retire into thyself. For nowhere either with more quiet or more freedom from trouble does a man retire than into his own soul, particularly when he has within him such thoughts that by looking into them he is immediately in perfect tranquillity.</p>
<p>Constantly then give to thyself this retreat, and renew thyself; and let thy principles be brief and fundamental, which, as soon as thou shalt recur to them, will be sufficient to cleanse the soul completely, and to send thee back free from all discontent with the things to which thou returnest.</p>
<p>The universe is transformation: life is opinion. Remove the opinion, and there is removed the complaint, "I have been harmed." Remove the complaint, "I have been harmed," and the harm is removed.</p>
<p>What does not make a man worse than he was, also does not make his life worse, nor does it harm him either from without or from within.</p>`,
        },
        {
          title: 'Book VI — Steadfast Purpose',
          html: `<h2>Book VI &mdash; Steadfast Purpose</h2>
<p>The best way of avenging thyself is not to become like the wrongdoer. Take pleasure in one thing and rest in it, in passing from one social act to another social act, thinking of God.</p>
<p>Be not disgusted, nor discouraged, nor dissatisfied, if thou dost not succeed in doing everything according to right principles; but when thou hast failed, return back again, and be content if the greater part of what thou doest is consistent with man's nature, and love this to which thou returnest.</p>
<p>How much trouble he avoids who does not look to see what his neighbour says or does or thinks, but only to what he does himself, that it may be just and pure; or as Agathon says, look not round at the depraved morals of others, but run straight along the line without deviating from it.</p>`,
        },
      ],
    },
    {
      id: 'demo-book-metamorphosis',
      title: 'The Metamorphosis',
      author: 'Franz Kafka',
      coverDataUrl: makeCoverDataUrl('The Metamorphosis', 'Franz Kafka', '#1c242b', '#6d94a8'),
      chapters: [
        {
          title: 'I. The Awakening',
          html: `<h2>I. The Awakening</h2>
<p>One morning, when Gregor Samsa woke from troubled dreams, he found himself transformed in his bed into a horrible vermin. He lay on his armour-like back, and if he lifted his head a little he could see his brown belly, slightly domed and divided by arches into stiff sections. The bedding was hardly able to cover it and seemed ready to slide off any moment.</p>
<p>"What's happened to me?" he thought. It wasn't a dream. His room, a proper human room although a little too small, lay peacefully between its four familiar walls. A collection of textile samples lay spread out on the table &mdash; Samsa was a travelling salesman &mdash; and above it there hung a picture that he had recently cut out of an illustrated magazine and housed in a nice, gilded frame.</p>
<p>Gregor then turned to look out the window at the dull weather. Drops of rain could be heard hitting the pane, which made him feel quite sad. "How about if I sleep a little bit longer and forget all this nonsense," he thought, but that was something he was unable to do because he was used to sleeping on his right, and in his present state couldn't get into that position.</p>`,
        },
        {
          title: 'II. Silence in the Room',
          html: `<h2>II. Silence in the Room</h2>
<p>It was not until it was getting dark that evening that Gregor awoke from his deep and coma-like sleep. He would have woken soon afterwards anyway even if he hadn't been disturbed, as he had had enough sleep and felt fully rested. But he had the impression that some hurried steps and the sound of the door leading into the front room being carefully shut had woken him.</p>
<p>The light of the electric street lamps lay palely here and there on the ceiling and on the higher parts of the furniture, but down below, where Gregor was, it was dark. He pushed himself over to the door, feeling his way clumsily with his antennae &mdash; of which he was now beginning to learn the value &mdash; in order to see what had been happening there.</p>
<p>There near the door was a bowl filled with fresh milk in which little sops of white bread were floating. He nearly laughed with joy, as he was now much hungrier than he had been that morning, and immediately dipped his head almost over the eyes into the milk.</p>`,
        },
      ],
    },
    {
      id: 'demo-book-walden',
      title: 'Walden',
      author: 'Henry David Thoreau',
      coverDataUrl: makeCoverDataUrl('Walden', 'Henry David Thoreau', '#192623', '#6ca388'),
      chapters: [
        {
          title: 'Where I Lived, and What I Lived For',
          html: `<h2>Where I Lived, and What I Lived For</h2>
<p>When first I took up my abode in the woods, that is, began to spend my nights as well as days there, which, by accident, was on Independence Day, or the fourth of July, 1845, my house was not finished for winter, but was merely a defence against the rain, without plastering or chimney, the walls being of rough, weather-stained boards, with wide chinks, which made it cool at night.</p>
<p>The upright white hewn studs and freshly planed door and window casings gave it a clean and airy look, especially in the morning, when its timbers were saturated with dew, so that I fancied that by noon some sweet gum would exude from them. To my imagination it retained throughout the day more or less of this auroral character, reminding me of a certain house on a mountain which I had visited a year before.</p>
<p>I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived. I did not wish to live what was not life, living is so dear; nor did I wish to practise resignation, unless it was quite necessary.</p>
<p>Simplicity, simplicity, simplicity! I say, let your affairs be as two or three, and not a hundred or a thousand; instead of a million count half a dozen, and keep your accounts on your thumb-nail.</p>`,
        },
        {
          title: 'Solitude',
          html: `<h2>Solitude</h2>
<p>This is a delicious evening, when the whole body is one sense, and imbibes delight through every pore. I go and come with a strange liberty in Nature, a part of herself. As I walk along the stony shore of the pond in my shirt-sleeves, though it is cool as well as cloudy and windy, and I see nothing special to attract me, all the elements are unusually congenial to me.</p>
<p>Sympathy with the fluttering alder and poplar leaves almost takes away my breath; yet, like the lake, my serenity is rippled but not ruffled. These small waves raised by the evening wind are as remote from storm as the smooth reflecting surface. Though it is now dark, the wind still blows and roars in the wood, the waves still dash, and some creatures lull the rest with their notes.</p>
<p>I find it wholesome to be alone the greater part of the time. To be in company, even with the best, is soon wearisome and dissipating. I love to be alone. I never found the companion that was so companionable as solitude.</p>`,
        },
      ],
    },
  ];
}
